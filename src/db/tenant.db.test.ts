import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/db/connect";
import { createTestDatabase, type TestDatabase } from "@/db/db-harness.test-utils";
import * as schema from "@/db/schema";
import { TenantContextError, withTenant } from "@/db/tenant";

// ADR-042: withTenant on real Postgres, as the application role bp_app (never the owner), through a pg Pool like
// the application's (ADR-041).

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

let database: TestDatabase;
let single: Pool; // max 1: every call reuses the same physical connection
let many: Pool;
let singleDb: Database;
let manyDb: Database;

const poolDb = (pool: Pool): Database => drizzle(pool, { schema }) as unknown as Database;

async function read(handle: { execute: Database["execute"] }, name: string): Promise<string | null> {
  const result = await handle.execute(sql`select current_setting(${name}, true) as v`);
  return (result.rows[0] as { v: string | null }).v;
}

// Postgres keeps a custom setting defined (as an empty string) after a transaction-local set_config ends in the same
// session. Policies read it through nullif(..., ''), so null and '' both mean "nobody".
const nobody = (value: string | null): boolean => value === null || value === "";

beforeAll(async () => {
  database = await createTestDatabase();
  single = new Pool({ connectionString: database.appUrl, max: 1 });
  many = new Pool({ connectionString: database.appUrl, max: 8 });
  // The database is dropped WITH (FORCE) after the pools end; an idle-client error at that moment is not a failure.
  for (const pool of [single, many]) pool.on("error", () => undefined);
  singleDb = poolDb(single);
  manyDb = poolDb(many);
});

afterAll(async () => {
  await single?.end();
  await many?.end();
  await database?.drop();
});

describe("withTenant (ADR-042)", () => {
  it("runs as the application role, not the owner", async () => {
    const result = await withTenant(singleDb, { userId: USER_A, role: "user" }, (tx) =>
      tx.execute(sql`select current_user as u, (select rolbypassrls from pg_roles where rolname = current_user) as bypass`),
    );
    expect(result.rows[0]).toEqual({ u: "bp_app", bypass: false });
  });

  it("makes app.user_id and app.role visible inside the callback", async () => {
    const seen = await withTenant(singleDb, { userId: USER_A, role: "user" }, async (tx) => ({
      user: await read(tx, "app.user_id"),
      role: await read(tx, "app.role"),
    }));
    expect(seen).toEqual({ user: USER_A, role: "user" });
  });

  it("carries the operator role", async () => {
    const role = await withTenant(singleDb, { userId: USER_A, role: "operator" }, (tx) => read(tx, "app.role"));
    expect(role).toBe("operator");
  });

  it("returns the callback's value and normalises the uuid to lower case", async () => {
    const value = await withTenant(singleDb, { userId: USER_A.toUpperCase(), role: "user" }, async (tx) => read(tx, "app.user_id"));
    expect(value).toBe(USER_A);
  });

  it("does not show the user after a commit, on the same connection", async () => {
    const pidBefore = await singleDb.execute(sql`select pg_backend_pid() as pid`);
    await withTenant(singleDb, { userId: USER_A, role: "user" }, (tx) => read(tx, "app.user_id"));
    const after = await read(singleDb, "app.user_id");
    const pidAfter = await singleDb.execute(sql`select pg_backend_pid() as pid`);
    expect(pidAfter.rows[0]).toEqual(pidBefore.rows[0]); // proves the connection was reused
    expect(nobody(after)).toBe(true);
    expect(nobody(await read(singleDb, "app.role"))).toBe(true);
  });

  it("does not show the user after a rollback caused by a throw, on the same connection", async () => {
    const pidBefore = await singleDb.execute(sql`select pg_backend_pid() as pid`);
    await expect(
      withTenant(singleDb, { userId: USER_A, role: "user" }, async (tx) => {
        expect(await read(tx, "app.user_id")).toBe(USER_A);
        throw new Error("stop");
      }),
    ).rejects.toThrow("stop");
    const pidAfter = await singleDb.execute(sql`select pg_backend_pid() as pid`);
    expect(pidAfter.rows[0]).toEqual(pidBefore.rows[0]);
    expect(nobody(await read(singleDb, "app.user_id"))).toBe(true);
  });

  it("does not show the user after a failing SQL statement rolled the transaction back", async () => {
    await expect(
      withTenant(singleDb, { userId: USER_A, role: "user" }, (tx) => tx.execute(sql`select 1/0`)),
    ).rejects.toThrow();
    expect(nobody(await read(singleDb, "app.user_id"))).toBe(true);
  });

  it("a pooled connection reused by user B never carries user A", async () => {
    await withTenant(singleDb, { userId: USER_A, role: "operator" }, (tx) => read(tx, "app.user_id"));
    const seenByB = await withTenant(singleDb, { userId: USER_B, role: "user" }, async (tx) => ({
      user: await read(tx, "app.user_id"),
      role: await read(tx, "app.role"),
    }));
    expect(seenByB).toEqual({ user: USER_B, role: "user" });
  });

  it("an anonymous request (no withTenant) sees no user on a fresh connection", async () => {
    const pool = new Pool({ connectionString: database.appUrl, max: 1 });
    try {
      expect(await read(poolDb(pool), "app.user_id")).toBeNull();
    } finally {
      await pool.end();
    }
  });

  it("20 parallel calls with different users never see each other's value", async () => {
    const ids = Array.from({ length: 20 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    const results = await Promise.all(
      ids.map((userId, i) =>
        withTenant(manyDb, { userId, role: "user" }, async (tx) => {
          const first = await read(tx, "app.user_id");
          await tx.execute(sql`select pg_sleep(${((i * 7) % 5) / 100})`);
          const second = await read(tx, "app.user_id");
          return { userId, first, second };
        }),
      ),
    );
    for (const r of results) {
      expect(r.first).toBe(r.userId);
      expect(r.second).toBe(r.userId);
    }
    // And afterwards every pooled connection is clean.
    const after = await Promise.all(Array.from({ length: 8 }, () => read(manyDb, "app.user_id")));
    expect(after.every(nobody)).toBe(true);
  });

  it("rejects an invalid uuid before any SQL is sent", async () => {
    const spy = vi.spyOn(singleDb, "transaction");
    const bad = ["", "not-a-uuid", "11111111-1111-4111-8111-11111111111", `${USER_A} `, "11111111111141118111111111111111"];
    for (const userId of bad) {
      await expect(withTenant(singleDb, { userId, role: "user" }, async () => 1)).rejects.toBeInstanceOf(TenantContextError);
    }
    await expect(withTenant(singleDb, { userId: USER_A, role: "admin" as "user" }, async () => 1)).rejects.toBeInstanceOf(TenantContextError);
    await expect(withTenant(singleDb, undefined as unknown as { userId: string; role: "user" }, async () => 1)).rejects.toBeInstanceOf(
      TenantContextError,
    );
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("rejects a userId carrying quotes or SQL, and never echoes it", async () => {
    const hostile = `${USER_A}', true); drop table users; --`;
    const spy = vi.spyOn(singleDb, "transaction");
    const error = await withTenant(singleDb, { userId: hostile, role: "user" }, async () => 1).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TenantContextError);
    expect((error as Error).message).not.toContain("drop table");
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("nested call with the same context reuses the same transaction", async () => {
    const pids = await withTenant(singleDb, { userId: USER_A, role: "user" }, async (tx) => {
      const outer = await tx.execute(sql`select txid_current() as t`);
      const inner = await withTenant(tx, { userId: USER_A, role: "user" }, (tx2) => tx2.execute(sql`select txid_current() as t`));
      return { outer: outer.rows[0], inner: inner.rows[0] };
    });
    expect(pids.inner).toEqual(pids.outer);
  });

  it("nested call with a different user or role throws and does not change the identity", async () => {
    await withTenant(singleDb, { userId: USER_A, role: "user" }, async (tx) => {
      await expect(withTenant(tx, { userId: USER_B, role: "user" }, async () => 1)).rejects.toBeInstanceOf(TenantContextError);
      await expect(withTenant(tx, { userId: USER_A, role: "operator" }, async () => 1)).rejects.toBeInstanceOf(TenantContextError);
      expect(await read(tx, "app.user_id")).toBe(USER_A);
    });
  });

  it("refuses a transaction it did not open", async () => {
    await singleDb.transaction(async (plain) => {
      await expect(withTenant(plain, { userId: USER_A, role: "user" }, async () => 1)).rejects.toBeInstanceOf(TenantContextError);
    });
  });

  it("forgets the transaction once the callback ends (a leaked tx cannot be reused as tenant)", async () => {
    let leaked: Parameters<Parameters<typeof withTenant>[2]>[0] | undefined;
    await withTenant(singleDb, { userId: USER_A, role: "user" }, async (tx) => {
      leaked = tx;
    });
    await expect(withTenant(leaked!, { userId: USER_A, role: "user" }, async () => 1)).rejects.toBeInstanceOf(TenantContextError);
  });
});
