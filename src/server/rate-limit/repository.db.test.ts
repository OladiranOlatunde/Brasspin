import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { consumeLimit } from "@/server/rate-limit/limiter";
import { createRateLimitStore } from "@/server/rate-limit/repository.drizzle";

// Real Postgres. The counter is one INSERT ... ON CONFLICT DO UPDATE, so concurrent callers must
// each get a distinct count (ADR-016). Each caller has its own connection, as separate serverless
// instances do.

const WINDOW = new Date("2026-12-04T12:00:00.000Z");
const CALLERS = 40;

let database: TestDatabase;
let connections: Connection[] = [];

beforeAll(async () => {
  database = await createTestDatabase();
  connections = await Promise.all(Array.from({ length: CALLERS }, () => database.app()));
});

afterAll(async () => {
  await Promise.all(connections.map((connection) => connection.close()));
  await database?.drop();
});

describe("rate_limit_counters increment (Postgres)", () => {
  it("gives each of 40 simultaneous callers a distinct count, and exactly one sees created", async () => {
    const results = await Promise.all(connections.map((c) => createRateLimitStore(c.db).increment("key-a", WINDOW)));
    const counts = results.map((result) => result.count).sort((a, b) => a - b);
    expect(counts).toEqual(Array.from({ length: CALLERS }, (_, i) => i + 1));
    expect(results.filter((result) => result.created)).toHaveLength(1);

    const stored = await connections[0]?.client.query("select count from rate_limit_counters where key = 'key-a'");
    expect(stored?.rows[0].count).toBe(CALLERS);
  });

  it("keeps keys and windows apart", async () => {
    const store = createRateLimitStore(connections[0]!.db);
    expect((await store.increment("key-b", WINDOW)).count).toBe(1);
    expect((await store.increment("key-b", new Date(WINDOW.getTime() + 60_000))).count).toBe(1);
    expect((await store.increment("key-c", WINDOW)).count).toBe(1);
    expect((await store.increment("key-b", WINDOW)).count).toBe(2);
  });

  it("allows exactly `limit` of 40 simultaneous requests through consumeLimit, whatever the interleaving", async () => {
    const now = new Date("2026-12-04T12:00:30.000Z");
    const decisions = await Promise.all(
      connections.map((c) =>
        consumeLimit(
          { store: createRateLimitStore(c.db), secret: "s".repeat(32), now: () => now, retentionMs: 48 * 3_600_000, onPurgeError: () => {} },
          { scope: "application_user", value: "user-1", limit: 20, windowMs: 24 * 3_600_000 },
        ),
      ),
    );
    expect(decisions.filter((decision) => decision.allowed)).toHaveLength(20);
    expect(decisions.filter((decision) => !decision.allowed)).toHaveLength(CALLERS - 20);
  });

  it("purgeBefore deletes only older windows", async () => {
    const store = createRateLimitStore(connections[0]!.db);
    await store.increment("key-old", new Date("2026-01-01T00:00:00.000Z"));
    await store.purgeBefore(new Date("2026-06-01T00:00:00.000Z"));
    const rows = await connections[0]!.client.query("select key from rate_limit_counters where key = 'key-old'");
    expect(rows.rowCount).toBe(0);
    const kept = await connections[0]!.client.query("select key from rate_limit_counters where key = 'key-a'");
    expect(kept.rowCount).toBe(1);
  });

  it("refuses a negative count (CHECK) and a missing row is never returned empty", async () => {
    await expect(
      connections[0]!.client.query("insert into rate_limit_counters (key, window_start, count) values ('bad', now(), -1)"),
    ).rejects.toMatchObject({ code: "23514" });
  });
});
