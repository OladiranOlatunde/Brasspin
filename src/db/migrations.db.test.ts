import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, readMigrations, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";

// Real Postgres (CI "db" job). Proves what the static migration tests in migrations.test.ts can
// only read: the migrations apply in order, the runtime role cannot rewrite trust data, the R3
// CHECK and nullable draft columns work, and the new CHECK accepts every row that already exists.

const APPEND_ONLY = ["audit_log", "settlements", "payment_confirmations", "receipts", "click_events", "conversion_events"];
const RECEIPT_CONTROL_COLUMNS = ["is_public", "allow_search_engines", "show_spend", "voided_at"];

const USER = "11111111-1111-4111-8111-111111111111";
const STARTUP = "22222222-2222-4222-8222-222222222222";

let database: TestDatabase;
let owner: Connection;
let app: Connection;

async function sqlState(run: Promise<unknown>): Promise<string | null> {
  try {
    await run;
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "unknown";
  }
}

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.client.query("insert into users (id, email) values ($1, 'founder@example.com')", [USER]);
  await owner.client.query(
    "insert into startups (id, owner_user_id, slug, name, website_url, pitch, country) values ($1, $2, 'acme', 'Acme', 'https://acme.example.com', 'p', 'US')",
    [STARTUP, USER],
  );
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("migrations", () => {
  it("apply in journal order onto an empty database and create the runtime role", async () => {
    const tables = await owner.client.query("select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'");
    expect(tables.rows[0].n).toBeGreaterThan(30);
    const role = await owner.client.query("select rolsuper, rolbypassrls, rolcreaterole, rolcreatedb from pg_roles where rolname = 'bp_app'");
    expect(role.rows[0]).toEqual({ rolsuper: false, rolbypassrls: false, rolcreaterole: false, rolcreatedb: false });
  });

  it("the journal lists each migration once, in order", () => {
    const tags = readMigrations().map((migration) => migration.tag);
    expect(tags).toEqual([...tags].sort());
    expect(new Set(tags).size).toBe(tags.length);
  });
});

describe("append-only grants, as bp_app (ADR-016)", () => {
  it.each(APPEND_ONLY)("%s: UPDATE and DELETE fail with 42501 (insufficient_privilege)", async (table) => {
    // Permission is checked when the statement is planned, so no rows are needed.
    expect(await sqlState(app.client.query(`update ${table} set id = id where false`))).toBe("42501");
    expect(await sqlState(app.client.query(`delete from ${table} where false`))).toBe("42501");
  });

  it.each(APPEND_ONLY)("%s: TRUNCATE fails with 42501", async (table) => {
    expect(await sqlState(app.client.query(`truncate ${table}`))).toBe("42501");
  });

  it.each(APPEND_ONLY)("%s: SELECT is allowed", async (table) => {
    expect(await sqlState(app.client.query(`select 1 from ${table} limit 1`))).toBeNull();
  });

  it("audit_log accepts an INSERT from bp_app", async () => {
    const result = await app.client.query(
      "insert into audit_log (actor_kind, action, entity_type, entity_id) values ('system', 'test.insert', 'test', gen_random_uuid()) returning id",
    );
    expect(result.rowCount).toBe(1);
  });

  it.each(RECEIPT_CONTROL_COLUMNS)("receipts.%s is updatable by bp_app", async (column) => {
    expect(await sqlState(app.client.query(`update receipts set ${column} = ${column} where false`))).toBeNull();
  });

  it("every other receipts column is not updatable by bp_app", async () => {
    const columns = await owner.client.query("select column_name from information_schema.columns where table_name = 'receipts'");
    const rest = columns.rows.map((row) => row.column_name as string).filter((name) => !RECEIPT_CONTROL_COLUMNS.includes(name));
    expect(rest.length).toBeGreaterThan(0);
    for (const column of rest) {
      expect(await sqlState(app.client.query(`update receipts set ${column} = ${column} where false`)), column).toBe("42501");
    }
  });

  it("the other tables are read-write for bp_app, and TRUNCATE is never granted", async () => {
    const tables = await owner.client.query(
      "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'",
    );
    const names = tables.rows.map((row) => row.table_name as string).filter((name) => !APPEND_ONLY.includes(name));
    for (const name of names) {
      const grants = await owner.client.query(
        "select has_table_privilege('bp_app', $1, 'SELECT') s, has_table_privilege('bp_app', $1, 'INSERT') i, has_table_privilege('bp_app', $1, 'UPDATE') u, has_table_privilege('bp_app', $1, 'DELETE') d, has_table_privilege('bp_app', $1, 'TRUNCATE') t",
        [name],
      );
      expect(grants.rows[0], name).toEqual({ s: true, i: true, u: true, d: true, t: false });
    }
  });

  it("bp_app cannot create objects or tables", async () => {
    expect(await sqlState(app.client.query("create table bp_app_should_fail (id int)"))).toBe("42501");
  });
});

describe("R3: nullable draft offer columns and offers_published_complete_check", () => {
  const insertOffer = (id: string, status: string, columns: Record<string, unknown>) => {
    const names = Object.keys(columns);
    return owner.client.query(
      `insert into offers (id, startup_id, slug, status${names.map((name) => `, ${name}`).join("")}) values ($1, $2, $3, $4${names.map((_, i) => `, $${i + 5}`).join("")})`,
      [id, STARTUP, `offer-${id}`, status, ...names.map((name) => columns[name])],
    );
  };

  it("accepts a draft with every one of the eleven columns null", async () => {
    expect(await sqlState(insertOffer("aaaaaaaa-0000-4000-8000-000000000001", "draft", {}))).toBeNull();
  });

  it("refuses a live offer with a null required column (23514, check_violation)", async () => {
    expect(await sqlState(insertOffer("aaaaaaaa-0000-4000-8000-000000000002", "live", {}))).toBe("23514");
  });

  it("refuses every non-draft status while any one of the eleven columns is null", async () => {
    for (const status of ["pending_payment", "live", "paused", "filled", "closed", "expired"]) {
      expect(await sqlState(insertOffer(crypto.randomUUID(), status, { title: "A valid title" })), status).toBe("23514");
    }
  });

  it("refuses an UPDATE that publishes an incomplete draft, and allows it once complete", async () => {
    const id = "aaaaaaaa-0000-4000-8000-000000000003";
    await insertOffer(id, "draft", { title: "A valid title" });
    expect(await sqlState(owner.client.query("update offers set status = 'live' where id = $1", [id]))).toBe("23514");
    expect(
      await sqlState(
        owner.client.query(
          `update offers set status = 'live', product_url = 'https://x.example.com', objective = 'signups',
             deliverable_type = 'sponsored_distribution', audience_problem = 'a', must_show = 'm', no_go = 'n',
             platforms = '{youtube}', usage_rights = '{}'::jsonb, terms = '{}'::jsonb, slots_total = 1
           where id = $1`,
          [id],
        ),
      ),
    ).toBeNull();
  });

  it("still enforces the other columns' constraints on a draft (slots_total must be positive when set)", async () => {
    expect(await sqlState(insertOffer(crypto.randomUUID(), "draft", { slots_total: 0 }))).toBe("23514");
  });
});

describe("R9: deals.status default", () => {
  it("is awaiting_confirmation", async () => {
    const row = await owner.client.query(
      "select column_default from information_schema.columns where table_name = 'deals' and column_name = 'status'",
    );
    expect(row.rows[0].column_default).toContain("awaiting_confirmation");
  });
});

describe("existing rows satisfy the new CHECK (migration 0003 over populated data)", () => {
  let before: TestDatabase;
  let connection: Connection;

  beforeAll(async () => {
    before = await createTestDatabase({ migrate: false });
    // Schema as it was before R3: migrations 0000 to 0002.
    await before.applyMigrations(0, 3);
    connection = await before.owner();
    await connection.client.query("insert into users (id, email) values ($1, 'f@example.com')", [USER]);
    await connection.client.query(
      "insert into startups (id, owner_user_id, slug, name, website_url, pitch, country) values ($1, $2, 'acme', 'Acme', 'https://a.example.com', 'p', 'US')",
      [STARTUP, USER],
    );
    // Before R3 every one of the eleven columns was NOT NULL, so every row in every status is complete.
    for (const [index, status] of ["draft", "pending_payment", "live", "paused", "filled", "closed", "expired"].entries()) {
      await connection.client.query(
        `insert into offers (id, startup_id, slug, status, title, product_url, objective, deliverable_type, audience_problem,
           must_show, no_go, platforms, usage_rights, terms, slots_total)
         values (gen_random_uuid(), $1, $2, $3, 'A valid title', 'https://x.example.com', 'signups', 'sponsored_distribution', 'a', 'm', 'n',
           '{youtube}', '{}'::jsonb, '{}'::jsonb, 1)`,
        [STARTUP, `existing-${index}`, status],
      );
    }
  });

  afterAll(async () => {
    await connection?.close();
    await before?.drop();
  });

  it("applies 0003 and 0004 over rows in every offer status without a constraint error", async () => {
    await before.applyMigrations(3, 5);
    const rows = await connection.client.query("select count(*)::int as n from offers");
    expect(rows.rows[0].n).toBe(7);
    // The constraint is validated, not NOT VALID: Postgres checked the existing rows when it was added.
    const check = await connection.client.query(
      "select convalidated from pg_constraint where conname = 'offers_published_complete_check'",
    );
    expect(check.rows[0].convalidated).toBe(true);
  });
});
