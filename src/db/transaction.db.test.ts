import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DB_STATEMENT_TIMEOUT_MS } from "@/config/constants";
import { createDatabase, type Database } from "@/db/connect";
import { createTestDatabase, type TestDatabase } from "@/db/db-harness.test-utils";

// B-0 (ADR-041): the application's own driver (a pg Pool through drizzle-orm/node-postgres) against plain Postgres.
// It proves what the old Neon HTTP driver could not do: a multi-statement transaction that rolls back on error.

let database: TestDatabase;
let db: Database;

beforeAll(async () => {
  database = await createTestDatabase({ migrate: false });
  const owner = await database.owner();
  await owner.client.query("create table tx_probe (id int primary key, note text not null)");
  await owner.close();
  db = createDatabase(database.ownerUrl);
});

afterAll(async () => {
  await db?.$client.end();
  await database?.drop();
});

const count = async (): Promise<number> => {
  const result = await db.execute(sql`select count(*)::int as n from tx_probe`);
  return (result.rows[0] as { n: number }).n;
};

describe("transactions on the application driver", () => {
  it("commits every statement when the callback finishes", async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`insert into tx_probe values (1, 'a')`);
      await tx.execute(sql`insert into tx_probe values (2, 'b')`);
    });
    expect(await count()).toBe(2);
  });

  it("rolls back every statement when the callback throws", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`insert into tx_probe values (3, 'c')`);
        throw new Error("stop");
      }),
    ).rejects.toThrow("stop");
    expect(await count()).toBe(2);
  });

  it("rolls back the earlier statements when a later one fails in the database", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`insert into tx_probe values (4, 'd')`);
        await tx.execute(sql`insert into tx_probe values (1, 'duplicate key')`);
      }),
    ).rejects.toThrow();
    expect(await count()).toBe(2);
  });

  it("applies the statement timeout once per connection", async () => {
    const result = await db.execute(sql`select current_setting('statement_timeout') as value`);
    expect((result.rows[0] as { value: string }).value).toBe(`${DB_STATEMENT_TIMEOUT_MS / 1000}s`);
  });
});
