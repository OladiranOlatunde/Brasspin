import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { is } from "drizzle-orm";
import { getTableConfig, PgDialect, PgTable, type PgColumn } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { inList } from "@/db/columns";
import { DEAL_STATUSES, DELIVERABLE_STATUSES, OFFER_STATUSES } from "@/server/domain/enums";

const tables = Object.values(schema as Record<string, unknown>).filter((value): value is PgTable =>
  is(value, PgTable),
);
const configs = tables.map((table) => getTableConfig(table));

const columnsOf = () =>
  configs.flatMap((config) =>
    config.columns.map((column) => ({
      key: `${config.name}.${column.name}`,
      column: column as PgColumn,
    })),
  );

// docs/architecture/data-model.md section 8 and PRD 10.4.2, 10.4.4. Columns, not jsonb keys.
const MONEY_COLUMNS = [
  "offer_payments.amount_cents",
  "passes.amount_cents",
  "conversion_events.value_cents",
  "settlements.base_cents",
  "settlements.bonus_cents",
  "settlements.total_cents",
  "settlements.excluded_would_add_cents",
  "payment_confirmations.amount_cents",
  "purchases.amount_cents",
  "purchases.refunded_cents",
  "bonus_unlocks.amount_cents",
] as const;

// Not money. Derived hours with one decimal place (PRD 10.4.4, v1.1).
const NON_MONEY_DECIMALS = ["startups.median_reply_hours"];

const EXPECTED_TABLES = [
  "users",
  "startups",
  "pixel_sites",
  "creators",
  "social_accounts",
  "offers",
  "offer_payments",
  "applications",
  "deals",
  "deliverables",
  "deliverable_posts",
  "tracking_links",
  "click_events",
  "conversion_events",
  "metric_snapshots",
  "evidence_uploads",
  "settlements",
  "payment_confirmations",
  "receipts",
  "reliability_events",
  "alert_subscriptions",
  "notifications_outbox",
  "webhook_events",
  "integrity_flags",
  "reports",
  "audit_log",
  "stripe_connections",
  "purchases",
  "bonus_unlocks",
  "deal_feedback",
  "claim_tokens",
  "deadline_extensions",
];

// Created for the Auth.js adapter. The PRD does not specify them (OQ-48).
const ADAPTER_TABLES = ["accounts", "sessions", "verification_tokens"];

// Added by a founder ruling, not by the PRD: R15 (ADR-016) orders a Postgres rate-limit counter, and
// its Idempotency-Key requirement (OQ-56, approved) needs a store for the keys.
const RULING_TABLES = ["rate_limit_counters", "idempotency_keys"];

// Invite-first deals (ADR-038, founder decision 1 of 5 Dec).
const INVITE_TABLES = ["deal_invites", "invite_suppressions", "passes"];

// Event ingest (PRD 10.6 ingest, ruling 3): the per-startup rate window and founder-visible dropped count.
const INGEST_TABLES = ["ingest_rate_windows"];

describe("schema shape", () => {
  it("defines exactly the 32 PRD tables, the 3 Auth.js adapter tables and the 2 tables R15 adds and the 2 invite tables and the passes table and the ingest rate table", () => {
    expect(configs.map((config) => config.name).sort()).toEqual(
      [...EXPECTED_TABLES, ...ADAPTER_TABLES, ...RULING_TABLES, ...INVITE_TABLES, ...INGEST_TABLES].sort(),
    );
  });

  it("uses timestamptz for every timestamp", () => {
    const timestamps = columnsOf().filter(({ column }) => column.getSQLType().startsWith("timestamp"));
    expect(timestamps.length).toBeGreaterThan(0);
    for (const { key, column } of timestamps) {
      expect(column.getSQLType(), key).toBe("timestamp with time zone");
    }
  });

  it("constrains every status column the PRD constrains", () => {
    const checkNames = configs.flatMap((config) => config.checks.map((check) => check.name));
    for (const name of [
      "offers_status_check",
      "applications_status_check",
      "deals_status_check",
      "deliverables_status_check",
      "users_status_check",
      "offer_payments_status_check",
      "notifications_outbox_status_check",
      "integrity_flags_status_check",
      "stripe_connections_status_check",
      "purchases_status_check",
      "bonus_unlocks_state_check",
      "deadline_extensions_status_check",
    ]) {
      expect(checkNames, name).toContain(name);
    }
  });

  it("renders status CHECKs from the shared enum lists", () => {
    const dialect = new PgDialect();
    const sqlOf = (tableName: string, checkName: string) => {
      const config = configs.find((c) => c.name === tableName);
      const found = config?.checks.find((c) => c.name === checkName);
      if (!found) throw new Error(`missing check ${checkName}`);
      return dialect.sqlToQuery(found.value).sql;
    };
    for (const status of DEAL_STATUSES) expect(sqlOf("deals", "deals_status_check")).toContain(`'${status}'`);
    for (const status of OFFER_STATUSES) expect(sqlOf("offers", "offers_status_check")).toContain(`'${status}'`);
    for (const status of DELIVERABLE_STATUSES) {
      expect(sqlOf("deliverables", "deliverables_status_check")).toContain(`'${status}'`);
    }
    expect(DEAL_STATUSES).toHaveLength(13);
    expect(DELIVERABLE_STATUSES).toHaveLength(10);
    expect(OFFER_STATUSES).toHaveLength(7);
  });

  it("escapes quotes when it builds an IN list", () => {
    const column = configs[0]?.columns[0] as PgColumn;
    const rendered = new PgDialect().sqlToQuery(inList(column, ["it's", 7])).sql;
    expect(rendered).toContain("'it''s'");
    expect(rendered).toContain(", 7)");
  });
});

describe("money columns are integer cents", () => {
  it("has every money column the data model lists, each an integer", () => {
    const byKey = new Map(columnsOf().map(({ key, column }) => [key, column]));
    for (const key of MONEY_COLUMNS) {
      const column = byKey.get(key);
      expect(column, `${key} must exist`).toBeDefined();
      expect(column?.getSQLType(), key).toBe("integer");
    }
  });

  it("makes every column named *_cents an integer and lists it as money", () => {
    const centsColumns = columnsOf().filter(({ column }) => column.name.endsWith("_cents"));
    expect(centsColumns.map(({ key }) => key).sort()).toEqual([...MONEY_COLUMNS].sort());
    for (const { key, column } of centsColumns) {
      expect(column.getSQLType(), key).toBe("integer");
    }
  });

  it("uses no float, real, double, numeric, decimal or money type anywhere except hours", () => {
    const forbidden = /^(real|double precision|float|numeric|decimal|money)/;
    const offenders = columnsOf()
      .filter(({ key, column }) => forbidden.test(column.getSQLType()) && !NON_MONEY_DECIMALS.includes(key))
      .map(({ key, column }) => `${key}: ${column.getSQLType()}`);
    expect(offenders).toEqual([]);
  });

  it("keeps the non-money decimal allowlist honest", () => {
    const byKey = new Map(columnsOf().map(({ key, column }) => [key, column]));
    for (const key of NON_MONEY_DECIMALS) {
      expect(key.endsWith("_hours"), `${key} must not be a money column`).toBe(true);
      expect(byKey.has(key), key).toBe(true);
    }
  });
});

describe("generated migrations", () => {
  const directory = join(process.cwd(), "drizzle");
  const sqlFiles = readdirSync(directory).filter((file) => file.endsWith(".sql"));
  const migrationSql = sqlFiles.map((file) => readFileSync(join(directory, file), "utf8")).join("\n");

  it("exist and create the citext extension before any table", () => {
    expect(sqlFiles.length).toBeGreaterThanOrEqual(2);
    expect(sqlFiles[0]).toMatch(/^0000_/);
    expect(readFileSync(join(directory, sqlFiles[0] as string), "utf8")).toMatch(
      /create extension if not exists citext/i,
    );
  });

  it("declare every *_cents column as integer and never as a float", () => {
    const declared = [...migrationSql.matchAll(/"([a-z_]*_cents)"\s+([a-z]+(?: [a-z]+)?)/g)]
      .filter((match) => /^(integer|real|double|numeric|bigint|smallint|float)/i.test(match[2] ?? ""))
      .map((match) => `${match[1]}: ${match[2]}`);
    expect(declared.length).toBeGreaterThan(0);
    for (const declaration of declared) expect(declaration).toMatch(/: integer/);
  });

  it("contain no float, real, double precision or money types", () => {
    expect(migrationSql).not.toMatch(/\b(real|double precision|float4|float8|money)\b/i);
    const numerics = [...migrationSql.matchAll(/"([a-z_0-9]+)"\s+numeric/gi)].map((match) => match[1]);
    expect(numerics).toEqual(["median_reply_hours"]);
  });
});
