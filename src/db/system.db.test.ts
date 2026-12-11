import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import * as schema from "@/db/schema";
import { SystemRoleError, withSystem } from "@/db/system";
import { withTenant } from "@/db/tenant";

// ADR-042 section 3.2 and 3.4, migration 0013: the system login and the identity helpers, on real Postgres.
// The application side runs as bp_app and the system side as bp_system (never the owner).

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const STARTUP_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STARTUP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CREATOR_A = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

let database: TestDatabase;
let owner: Connection;
let appPool: Pool;
let systemPool: Pool;
let appDb: Database;
let systemDb: Database;

const poolDb = (pool: Pool): Database => drizzle(pool, { schema }) as unknown as Database;

async function sqlState(run: Promise<unknown>): Promise<string | null> {
  try {
    await run;
    return null;
  } catch (error) {
    // drizzle wraps the driver error: the SQLSTATE is on the cause.
    const e = error as { code?: string; cause?: { code?: string } };
    return e.cause?.code ?? e.code ?? "unknown";
  }
}

async function scalar(handle: { execute: Database["execute"] }, query: ReturnType<typeof sql>): Promise<string | null> {
  const result = await handle.execute(query);
  return (result.rows[0] as { v: string | null }).v;
}

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  appPool = new Pool({ connectionString: database.appUrl, max: 2 });
  systemPool = new Pool({ connectionString: database.systemUrl, max: 2 });
  for (const pool of [appPool, systemPool]) pool.on("error", () => undefined);
  appDb = poolDb(appPool);
  systemDb = poolDb(systemPool);

  for (const [id, email] of [
    [USER_A, "a@example.com"],
    [USER_B, "b@example.com"],
  ] as const) {
    await owner.client.query("insert into users (id, email) values ($1, $2)", [id, email]);
  }
  for (const [id, owner_id, slug] of [
    [STARTUP_A, USER_A, "acme-a"],
    [STARTUP_B, USER_B, "acme-b"],
  ] as const) {
    await owner.client.query(
      "insert into startups (id, owner_user_id, slug, name, website_url, pitch, country) values ($1, $2, $3, $3, 'https://x.example.com', 'p', 'US')",
      [id, owner_id, slug],
    );
  }
  await owner.client.query("insert into creators (id, user_id, handle, display_name, country) values ($1, $2, 'cre-a', 'Creator A', 'US')", [CREATOR_A, USER_A]);
});

afterAll(async () => {
  await appPool?.end();
  await systemPool?.end();
  await owner?.close();
  await database?.drop();
});

describe("the two login roles (ADR-042 section 3.2)", () => {
  it("both are NOSUPERUSER, NOBYPASSRLS, cannot create roles, databases or replicate, and own nothing", async () => {
    const roles = await owner.client.query(
      "select rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolreplication from pg_roles where rolname in ('bp_app', 'bp_system') order by rolname",
    );
    expect(roles.rows).toEqual([
      { rolname: "bp_app", rolsuper: false, rolbypassrls: false, rolcreaterole: false, rolcreatedb: false, rolreplication: false },
      { rolname: "bp_system", rolsuper: false, rolbypassrls: false, rolcreaterole: false, rolcreatedb: false, rolreplication: false },
    ]);
    const owned = await owner.client.query(
      "select count(*)::int as n from pg_class c join pg_roles r on r.oid = c.relowner where r.rolname in ('bp_app', 'bp_system')",
    );
    expect(owned.rows[0].n).toBe(0);
  });

  it("neither is a member of the other, or of any role, and neither has members", async () => {
    const members = await owner.client.query(
      `select r.rolname as role, m.rolname as member from pg_auth_members am
       join pg_roles r on r.oid = am.roleid join pg_roles m on m.oid = am.member
       where r.rolname in ('bp_app', 'bp_system') or m.rolname in ('bp_app', 'bp_system')`,
    );
    expect(members.rows).toEqual([]);
  });

  it("a bp_app connection cannot become bp_system, and a bp_system connection cannot become bp_app", async () => {
    expect(await sqlState(appDb.execute(sql`set role bp_system`))).toBe("42501");
    expect(await sqlState(systemDb.execute(sql`set role bp_app`))).toBe("42501");
    expect(await sqlState(appDb.execute(sql`set session authorization bp_system`))).toBe("42501");
    expect(await scalar(appDb, sql`select current_user as v`)).toBe("bp_app");
  });

  it("a forged app.role or app.user_id on the user path does not change which role runs", async () => {
    const who = await withTenant(appDb, { userId: USER_A, role: "operator" }, (tx) => scalar(tx, sql`select current_user as v`));
    expect(who).toBe("bp_app");
  });

  it("bp_system holds select, insert and update on deal_invites, passes and deals, and nothing else", async () => {
    const system = await database.system();
    try {
      for (const table of ["deal_invites", "passes", "deals"]) {
        const count = await system.client.query(`select count(*)::int as n from ${table}`);
        expect(count.rows[0].n).toBe(0);
        for (const [privilege, expected] of [
          ["SELECT", true],
          ["INSERT", true],
          ["UPDATE", true],
          ["DELETE", false],
          ["TRUNCATE", false],
        ] as const) {
          const has = await owner.client.query("select has_table_privilege('bp_system', $1, $2) as ok", [table, privilege]);
          expect({ table, privilege, ok: has.rows[0].ok }).toEqual({ table, privilege, ok: expected });
        }
      }
      // Everything else is outside the first group: no grant, so the database refuses.
      for (const table of ["users", "startups", "offers", "settlements", "audit_log", "sessions"]) {
        expect({ table, state: await sqlState(system.client.query(`select 1 from ${table} limit 1`)) }).toEqual({ table, state: "42501" });
      }
      expect(await sqlState(system.client.query("create table leak (id int)"))).toBe("42501");
    } finally {
      await system.close();
    }
  });
});

describe("withSystem", () => {
  it("runs on the bp_system login, in one transaction", async () => {
    const seen = await withSystem(systemDb, async (tx) => ({
      user: await scalar(tx, sql`select current_user as v`),
      // Two statements, one transaction: the same transaction id, which a pooled autocommit pair would not share.
      xid1: await scalar(tx, sql`select txid_current()::text as v`),
      xid2: await scalar(tx, sql`select txid_current()::text as v`),
    }));
    expect(seen.user).toBe("bp_system");
    expect(seen.xid1).toBe(seen.xid2);
  });

  it("refuses the user pool (bp_app) before the callback runs", async () => {
    let ran = false;
    await expect(
      withSystem(appDb, async () => {
        ran = true;
      }),
    ).rejects.toBeInstanceOf(SystemRoleError);
    expect(ran).toBe(false);
  });

  it("the refusal does not leak the connection string or the role found", async () => {
    const error = await withSystem(appDb, async () => undefined).catch((e: Error) => e);
    expect(String(error)).not.toContain("bp_app_test_only");
    expect(String(error)).not.toContain("bp_app");
  });

  it("refuses a transaction it did not open, including one from withTenant", async () => {
    await expect(withTenant(appDb, { userId: USER_A, role: "user" }, (tx) => withSystem(tx, async () => 1))).rejects.toBeInstanceOf(SystemRoleError);
    await expect(systemDb.transaction((tx) => withSystem(tx, async () => 1))).rejects.toBeInstanceOf(SystemRoleError);
  });

  it("nested withSystem reuses the same transaction", async () => {
    const [outer, inner] = await withSystem(systemDb, async (tx) => [
      await scalar(tx, sql`select pg_backend_pid()::text as v`),
      await withSystem(tx, (inner) => scalar(inner, sql`select pg_backend_pid()::text as v`)),
    ]);
    expect(inner).toBe(outer);
  });

  it("writes nothing to app.*: no identity is left on the pooled system connection", async () => {
    await withSystem(systemDb, (tx) => scalar(tx, sql`select 1::text as v`));
    const after = await scalar(systemDb, sql`select current_setting('app.user_id', true) as v`);
    expect(after === null || after === "").toBe(true);
  });

  it("a rolled-back system transaction leaves the connection usable and still bp_system", async () => {
    await expect(
      withSystem(systemDb, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await withSystem(systemDb, (tx) => scalar(tx, sql`select current_user as v`))).toBe("bp_system");
  });
});

describe("identity helpers (ADR-042 section 3.4), called as bp_app", () => {
  const helpers = sql`select app_user_id()::text as u, app_startup_id()::text as s, app_creator_id()::text as c`;
  const read = async (handle: { execute: Database["execute"] }) => (await handle.execute(helpers)).rows[0] as { u: string | null; s: string | null; c: string | null };

  it("return the caller's own user, startup and creator ids", async () => {
    expect(await withTenant(appDb, { userId: USER_A, role: "user" }, read)).toEqual({ u: USER_A, s: STARTUP_A, c: CREATOR_A });
  });

  it("return only the caller's own ids: user B has a startup and no creator", async () => {
    expect(await withTenant(appDb, { userId: USER_B, role: "user" }, read)).toEqual({ u: USER_B, s: STARTUP_B, c: null });
  });

  it("an anonymous call (no withTenant) gets null from all three", async () => {
    expect(await read(appDb)).toEqual({ u: null, s: null, c: null });
  });

  it("a user with no startup and no creator gets nulls for those two", async () => {
    const stranger = "33333333-3333-4333-8333-333333333333";
    expect(await withTenant(appDb, { userId: stranger, role: "user" }, read)).toEqual({ u: stranger, s: null, c: null });
  });

  it("a forged app.role alone changes nothing: all three stay null", async () => {
    const result = await appDb.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.role', 'operator', true)`);
      return read(tx);
    });
    expect(result).toEqual({ u: null, s: null, c: null });
  });

  it("an empty or malformed app.user_id is nobody, never an error", async () => {
    for (const value of ["", "not-a-uuid", "11111111-1111-4111-8111-11111111111", `${USER_A}; select 1`]) {
      const result = await appDb.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${value}, true)`);
        return read(tx);
      });
      expect(result).toEqual({ u: null, s: null, c: null });
    }
  });

  it("an upper-case uuid resolves to the same user", async () => {
    const result = await appDb.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${USER_A.toUpperCase()}, true)`);
      return read(tx);
    });
    expect(result.u).toBe(USER_A);
  });

  it("are SECURITY DEFINER, STABLE, with a pinned search_path, owned by the migration owner, not by bp_app", async () => {
    const rows = await owner.client.query(
      `select p.proname, p.prosecdef, p.provolatile, p.proconfig, r.rolname as owner, p.proacl::text as acl
       from pg_proc p join pg_roles r on r.oid = p.proowner
       where p.pronamespace = 'public'::regnamespace and p.proname in ('app_user_id', 'app_startup_id', 'app_creator_id') order by p.proname`,
    );
    expect(rows.rows.map((row) => row.proname)).toEqual(["app_creator_id", "app_startup_id", "app_user_id"]);
    for (const row of rows.rows) {
      expect(row.prosecdef).toBe(true);
      expect(row.provolatile).toBe("s");
      expect(row.proconfig).toEqual(["search_path=pg_catalog, public"]);
      expect(["bp_app", "bp_system"]).not.toContain(row.owner);
      // EXECUTE: the owner and bp_app only. No `=X` entry (PUBLIC) and no bp_system.
      expect(row.acl).toContain("bp_app=X/");
      expect(row.acl).not.toMatch(/(^|[{,])=X/);
      expect(row.acl).not.toContain("bp_system");
    }
  });

  it("bp_system cannot call them", async () => {
    for (const fn of ["app_user_id", "app_startup_id", "app_creator_id"]) {
      expect(await sqlState(systemDb.execute(sql.raw(`select ${fn}()`)))).toBe("42501");
    }
  });

  it("run on a reused pooled connection without carrying the previous user (pool of one)", async () => {
    const single = new Pool({ connectionString: database.appUrl, max: 1 });
    single.on("error", () => undefined);
    try {
      const db = poolDb(single);
      const first = await withTenant(db, { userId: USER_A, role: "user" }, async (tx) => ({ pid: await scalar(tx, sql`select pg_backend_pid()::text as v`), ids: await read(tx) }));
      const after = await withTenant(db, { userId: USER_B, role: "user" }, async (tx) => ({ pid: await scalar(tx, sql`select pg_backend_pid()::text as v`), ids: await read(tx) }));
      const anonymous = await read(db);
      expect(after.pid).toBe(first.pid);
      expect(first.ids.u).toBe(USER_A);
      expect(after.ids).toEqual({ u: USER_B, s: STARTUP_B, c: null });
      expect(anonymous).toEqual({ u: null, s: null, c: null });
    } finally {
      await single.end();
    }
  });
});

describe("migration 0013 changes no behaviour yet", () => {
  it("no table has row-level security enabled and no policy exists (RLS arrives with the service moves)", async () => {
    const enabled = await owner.client.query("select count(*)::int as n from pg_class where relrowsecurity and relnamespace = 'public'::regnamespace");
    const policies = await owner.client.query("select count(*)::int as n from pg_policies where schemaname = 'public'");
    expect(enabled.rows[0].n).toBe(0);
    expect(policies.rows[0].n).toBe(0);
  });
});
