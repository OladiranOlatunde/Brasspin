import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getTableName, isTable } from "drizzle-orm";
import * as schema from "@/db/schema";

// Static guards over the migration files. They need no database. The behaviour of the grants
// themselves (as bp_app, UPDATE on audit_log fails with 42501) is proved against Postgres in the
// *.db.test.ts files.

const DIRECTORY = join(process.cwd(), "drizzle");
const files = readdirSync(DIRECTORY).filter((name) => name.endsWith(".sql")).sort();
const sql = (name: string) => readFileSync(join(DIRECTORY, name), "utf8");
const all = files.map(sql).join("\n");

const APPEND_ONLY = ["audit_log", "settlements", "payment_confirmations", "receipts", "click_events", "conversion_events"];

const tablesCreated = [...all.matchAll(/CREATE TABLE "([a-z_]+)"/g)].map((match) => match[1] as string);

// The text of one statement, from its keyword to the next breakpoint.
const grantsFile = files.find((name) => name.includes("app_role_grants")) ?? "";
const grants = sql(grantsFile);
// A table created after the grants migration is granted by its own migration, in the same file.
const laterOrdinary = files
  .filter((name) => name > grantsFile)
  .flatMap((name) =>
    [...sql(name).matchAll(/^GRANT SELECT, INSERT, UPDATE, DELETE ON ([a-z_, ]+) TO bp_app;/gm)].flatMap((match) =>
      (match[1] ?? "").split(",").map((table) => table.trim()),
    ),
  );
const statement = (pattern: RegExp) => {
  const found = grants.split("--> statement-breakpoint").find((part) => pattern.test(part));
  if (!found) throw new Error(`no statement matches ${pattern}`);
  return found;
};

const namesIn = (text: string) =>
  text
    .replace(/--.*$/gm, "")
    .split(/\bON\b/i)[1]
    ?.split(/\b(?:TO|FROM)\b/i)[0]
    ?.split(",")
    .map((name) => name.trim())
    .filter(Boolean) ?? [];

describe("migration files", () => {
  it("are numbered in order with no gaps and none edited into another's slot", () => {
    expect(files.map((name) => Number(name.slice(0, 4)))).toEqual(files.map((_name, index) => index));
  });

  it("create exactly the tables the Drizzle schema declares", () => {
    const declared = Object.values(schema)
      .filter(isTable)
      .map((table) => getTableName(table))
      .sort();
    expect([...tablesCreated].sort()).toEqual(declared);
  });
});

describe("R15 grants (ADR-016)", () => {
  const appendOnly = namesIn(statement(/GRANT SELECT, INSERT ON audit_log/));
  const ordinary = [...namesIn(statement(/GRANT SELECT, INSERT, UPDATE, DELETE ON/)), ...laterOrdinary];

  it("name the six append-only tables for read and insert only", () => {
    expect([...appendOnly].sort()).toEqual([...APPEND_ONLY].sort());
  });

  it("revoke UPDATE, DELETE and TRUNCATE from the app role on those six", () => {
    expect([...namesIn(statement(/REVOKE UPDATE, DELETE, TRUNCATE ON/))].sort()).toEqual([...APPEND_ONLY].sort());
  });

  it("grant UPDATE on receipts for exactly the four controllable columns", () => {
    const text = statement(/GRANT UPDATE \(/);
    const columns = /GRANT UPDATE \(([^)]*)\)/.exec(text)?.[1]?.split(",").map((column) => column.trim()).sort();
    expect(columns).toEqual(["allow_search_engines", "is_public", "show_spend", "voided_at"]);
    expect(text).toMatch(/ON receipts TO bp_app/);
  });

  it("name every other table once, so no table is left without a decision", () => {
    expect([...appendOnly, ...ordinary].sort()).toEqual([...tablesCreated].sort());
    expect(new Set([...appendOnly, ...ordinary]).size).toBe(tablesCreated.length);
    expect(ordinary.filter((name) => APPEND_ONLY.includes(name))).toEqual([]);
  });

  it("never grant TRUNCATE, never use default privileges, never give the role a password or login", () => {
    const code = grants.replace(/--.*$/gm, "");
    expect(code).not.toMatch(/GRANT[^;]*TRUNCATE/i);
    expect(code).not.toMatch(/DEFAULT PRIVILEGES/i);
    expect(code).not.toMatch(/PASSWORD/i);
    expect(code).toMatch(/NOLOGIN NOSUPERUSER[^;]*NOBYPASSRLS/);
  });

  it("grant the sequence of every table with a serial id", () => {
    const serial = tablesCreated.filter((table) => new RegExp(`CREATE TABLE "${table}" \\([^;]*?"id" bigserial`).test(all));
    const sequences = [...grants.matchAll(/ON SEQUENCE ([^;]+) TO/g)].flatMap((match) =>
      (match[1] ?? "").split(",").map((name) => name.trim()),
    );
    expect(sequences.sort()).toEqual(serial.map((table) => `${table}_id_seq`).sort());
  });
});

describe("R3, R9 and R15 structure", () => {
  const structural = sql(files.find((name) => name.includes("rulings_r3_r9_r15")) ?? "");

  it("drops NOT NULL on exactly the eleven offer columns of ADR-004", () => {
    const dropped = [...structural.matchAll(/ALTER TABLE "offers" ALTER COLUMN "([a-z_]+)" DROP NOT NULL/g)].map((m) => m[1]);
    expect(dropped.sort()).toEqual(
      [
        "title", "product_url", "objective", "deliverable_type", "audience_problem", "must_show",
        "no_go", "platforms", "usage_rights", "terms", "slots_total",
      ].sort(),
    );
  });

  it("requires all eleven once the status is anything but draft", () => {
    const check = /CONSTRAINT "offers_published_complete_check" CHECK \(([\s\S]*?)\);/.exec(structural)?.[1] ?? "";
    expect(check).toContain(`"offers"."status" = 'draft' or`);
    for (const column of ["title", "product_url", "objective", "deliverable_type", "audience_problem", "must_show", "no_go", "platforms", "usage_rights", "terms", "slots_total"]) {
      expect(check).toContain(`"offers"."${column}" is not null`);
    }
  });

  it("sets the deal default to awaiting_confirmation", () => {
    expect(structural).toContain(`ALTER TABLE "deals" ALTER COLUMN "status" SET DEFAULT 'awaiting_confirmation'`);
  });

  it("creates the rate-limit counter keyed by (key, window_start)", () => {
    expect(structural).toMatch(/CREATE TABLE "rate_limit_counters"/);
    expect(structural).toMatch(/PRIMARY KEY\("key","window_start"\)/);
    expect(structural).toMatch(/CHECK \("rate_limit_counters"\."count" >= 0\)/);
  });
});

describe("ADR-042 system role migration (bp_system)", () => {
  const file = files.find((name) => name.includes("rls_system_role_helpers")) ?? "";
  const text = sql(file).replace(/--.*$/gm, "");

  it("creates bp_system NOLOGIN, NOSUPERUSER and NOBYPASSRLS, guarded so it can run twice, with no password", () => {
    expect(file).not.toBe("");
    expect(text).toMatch(/IF NOT EXISTS \(SELECT 1 FROM pg_roles WHERE rolname = 'bp_system'\)/);
    expect(text).toMatch(/CREATE ROLE bp_system NOLOGIN NOSUPERUSER[^;]*NOBYPASSRLS/);
    expect(text).not.toMatch(/PASSWORD/i);
    expect(text).not.toMatch(/\bALTER ROLE\b/i);
    expect(text).not.toMatch(/DEFAULT PRIVILEGES|TRUNCATE/i);
  });

  it("links no role to another: no GRANT of a role, no SET ROLE, no INHERIT", () => {
    expect(text).not.toMatch(/GRANT\s+bp_(app|system)\s+TO/i);
    expect(text).not.toMatch(/SET\s+ROLE|INHERIT|\bWITH\s+ADMIN\b/i);
  });

  it("gives bp_system select, insert and update on the three group-one tables only, never delete", () => {
    const grants = [...text.matchAll(/GRANT\s+([A-Z, ]+)\s+ON\s+([a-z_, ]+)\s+TO\s+bp_system/g)];
    expect(grants.map((match) => [match[1]?.trim(), match[2]?.trim()])).toEqual([["SELECT, INSERT, UPDATE", "deal_invites, passes, deals"]]);
  });

  it("makes each identity helper SECURITY DEFINER with a pinned search_path, executable by bp_app only", () => {
    for (const name of ["app_user_id", "app_startup_id", "app_creator_id"]) {
      const body = new RegExp(`CREATE OR REPLACE FUNCTION public\\.${name}\\(\\)[^;]*?\\$\\$`, "s").exec(text)?.[0] ?? "";
      expect(body).toMatch(/SECURITY DEFINER/);
      expect(body).toMatch(/SET search_path = pg_catalog, public/);
      expect(body).toMatch(/STABLE/);
    }
    expect(text).toMatch(/REVOKE ALL ON FUNCTION public\.app_user_id\(\), public\.app_startup_id\(\), public\.app_creator_id\(\) FROM PUBLIC/);
    expect(text).toMatch(/GRANT EXECUTE ON FUNCTION[^;]*TO bp_app;/);
    expect(text).not.toMatch(/GRANT EXECUTE[^;]*bp_system/);
  });

  it("enables no row-level security and creates no policy in this migration", () => {
    expect(text).not.toMatch(/ROW LEVEL SECURITY|CREATE POLICY/i);
  });
});
