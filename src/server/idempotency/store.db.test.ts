import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";

// Real Postgres, as bp_app. The claim is one INSERT ... ON CONFLICT DO UPDATE ... WHERE, so two
// simultaneous requests with one key cannot both win, and a dead or expired claim can be taken over.

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const T0 = new Date("2026-12-05T12:00:00.000Z");
const HOUR = 3_600_000;
const CALLERS = 20;

let database: TestDatabase;
let owner: Connection;
let connections: Connection[] = [];

const claim = (store: ReturnType<typeof createIdempotencyStore>, key: string, overrides: Partial<Parameters<typeof store.claim>[0]> = {}) =>
  store.claim({
    userId: USER,
    route: "/api/v1/offers/x/publish",
    key,
    requestHash: "hash-a",
    now: T0,
    expiresAt: new Date(T0.getTime() + 24 * HOUR),
    staleBefore: new Date(T0.getTime() - 60_000),
    ...overrides,
  });

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  connections = await Promise.all(Array.from({ length: CALLERS }, () => database.app()));
  await owner.db.insert(users).values([
    { id: USER, email: "a@example.com" },
    { id: OTHER, email: "b@example.com" },
  ]);
});

afterAll(async () => {
  await Promise.all(connections.map((connection) => connection.close()));
  await owner?.close();
  await database?.drop();
});

describe("idempotency_keys store (SQL as bp_app)", () => {
  it("20 simultaneous claims of one key on 20 connections give exactly one winner, and the rest see it in progress", async () => {
    const results = await Promise.all(connections.map((c) => claim(createIdempotencyStore(c.db), "race")));
    expect(results.filter((result) => result.claimed)).toHaveLength(1);
    const losers = results.filter((result) => !result.claimed);
    expect(losers).toHaveLength(CALLERS - 1);
    for (const loser of losers) {
      expect(loser).toMatchObject({ claimed: false, existing: { status: "in_progress", requestHash: "hash-a", response: null } });
    }
    const rows = await owner.client.query("select count(*)::int as n from idempotency_keys where key = 'race'");
    expect(rows.rows[0].n).toBe(1);
  });

  it("complete stores the response, and a later claim sees it completed with the same hash", async () => {
    const store = createIdempotencyStore(connections[0]!.db);
    const scope = { userId: USER, route: "/api/v1/offers/x/publish", key: "done" };
    expect((await claim(store, "done")).claimed).toBe(true);
    await store.complete(scope, "hash-a", { status: 201, body: '{"id":"a"}', contentType: "application/json" });
    expect(await claim(store, "done")).toEqual({
      claimed: false,
      existing: { status: "completed", requestHash: "hash-a", response: { status: 201, body: '{"id":"a"}', contentType: "application/json" } },
    });
  });

  it("complete with a different hash, or on a key that is not in progress, changes nothing", async () => {
    const store = createIdempotencyStore(connections[0]!.db);
    const scope = { userId: USER, route: "/api/v1/offers/x/publish", key: "guard" };
    await claim(store, "guard");
    await store.complete(scope, "someone-elses-hash", { status: 200, body: "{}", contentType: "application/json" });
    expect(await claim(store, "guard")).toMatchObject({ claimed: false, existing: { status: "in_progress" } });
    await store.complete(scope, "hash-a", { status: 200, body: "first", contentType: "text/plain" });
    await store.complete(scope, "hash-a", { status: 200, body: "second", contentType: "text/plain" });
    expect(await claim(store, "guard")).toMatchObject({ existing: { response: { body: "first" } } });
  });

  it("release frees an in-progress claim, and never deletes a completed one", async () => {
    const store = createIdempotencyStore(connections[0]!.db);
    const scope = { userId: USER, route: "/api/v1/offers/x/publish", key: "rel" };
    await claim(store, "rel");
    await store.release(scope, "hash-a");
    expect((await claim(store, "rel")).claimed).toBe(true);
    await store.complete(scope, "hash-a", { status: 200, body: "{}", contentType: "application/json" });
    await store.release(scope, "hash-a");
    expect(await claim(store, "rel")).toMatchObject({ claimed: false, existing: { status: "completed" } });
  });

  it("an in-progress claim older than staleBefore is taken over; a younger one is not", async () => {
    const store = createIdempotencyStore(connections[0]!.db);
    await claim(store, "stale", { now: new Date(T0.getTime() - 120_000) });
    expect((await claim(store, "stale", { now: T0, staleBefore: new Date(T0.getTime() - 300_000) })).claimed).toBe(false);
    const taken = await claim(store, "stale", { requestHash: "hash-b", now: T0, staleBefore: new Date(T0.getTime() - 60_000) });
    expect(taken.claimed).toBe(true);
    expect(await claim(store, "stale", { requestHash: "hash-b" })).toMatchObject({ claimed: false, existing: { requestHash: "hash-b" } });
  });

  it("a completed claim is never taken over as stale, only once it has expired", async () => {
    const store = createIdempotencyStore(connections[0]!.db);
    const scope = { userId: USER, route: "/api/v1/offers/x/publish", key: "exp" };
    await claim(store, "exp");
    await store.complete(scope, "hash-a", { status: 200, body: "{}", contentType: "application/json" });
    const lateButNotExpired = new Date(T0.getTime() + 23 * HOUR);
    expect((await claim(store, "exp", { now: lateButNotExpired, staleBefore: lateButNotExpired })).claimed).toBe(false);
    const expired = new Date(T0.getTime() + 24 * HOUR);
    const again = await claim(store, "exp", { requestHash: "hash-new", now: expired, expiresAt: new Date(expired.getTime() + 24 * HOUR) });
    expect(again.claimed).toBe(true);
    expect(await claim(store, "exp", { requestHash: "hash-new", now: expired })).toMatchObject({ existing: { status: "in_progress", response: null } });
  });

  it("scope is user + route + key: another user or route with the same key claims independently", async () => {
    const store = createIdempotencyStore(connections[0]!.db);
    expect((await claim(store, "scope")).claimed).toBe(true);
    expect((await claim(store, "scope", { userId: OTHER })).claimed).toBe(true);
    expect((await claim(store, "scope", { route: "/api/v1/offers/y/publish" })).claimed).toBe(true);
    expect((await claim(store, "scope")).claimed).toBe(false);
  });

  it("purgeExpired deletes only expired rows", async () => {
    const store = createIdempotencyStore(connections[0]!.db);
    await claim(store, "purge-old", { expiresAt: new Date(T0.getTime() - HOUR) });
    await claim(store, "purge-new", { expiresAt: new Date(T0.getTime() + HOUR) });
    await store.purgeExpired(T0);
    const rows = await owner.client.query("select key from idempotency_keys where key like 'purge-%'");
    expect(rows.rows.map((row) => row.key)).toEqual(["purge-new"]);
  });

  it("the CHECKs refuse a completed row without a response, an in-progress row with one, a bad status and an empty key", async () => {
    const insert = (columns: string, values: string) =>
      owner.client.query(`insert into idempotency_keys (user_id, route, key, request_hash, expires_at, ${columns}) values ('${USER}', '/r', 'k-${Math.random()}', 'h', now(), ${values})`)
        .then(() => null, (error: { code?: string }) => error.code);
    expect(await insert("status", "'completed'")).toBe("23514");
    expect(await insert("status, response_status, response_body", "'in_progress', 200, '{}'")).toBe("23514");
    expect(await insert("status", "'nope'")).toBe("23514");
    expect(
      await owner.client
        .query(`insert into idempotency_keys (user_id, route, key, request_hash, expires_at) values ('${USER}', '/r', '', 'h', now())`)
        .then(() => null, (error: { code?: string }) => error.code),
    ).toBe("23514");
  });

  it("deleting the user deletes their keys", async () => {
    const throwaway = "99999999-9999-4999-8999-999999999999";
    await owner.db.insert(users).values({ id: throwaway, email: "gone@example.com" });
    await claim(createIdempotencyStore(connections[0]!.db), "gone", { userId: throwaway });
    await owner.client.query("delete from users where id = $1", [throwaway]);
    const rows = await owner.client.query("select count(*)::int as n from idempotency_keys where user_id = $1", [throwaway]);
    expect(rows.rows[0].n).toBe(0);
  });
});

describe("the runner over the real store", () => {
  const request = (key: string, body: unknown) =>
    new Request("https://app.example.com/api/v1/offers/x/publish", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": key },
      body: JSON.stringify(body),
    });

  it("20 simultaneous requests with one key run the handler once; one gets the answer, the rest get 409 or the replay", async () => {
    // The handler is held until every other caller has been answered, so no caller can arrive after the
    // winner finished (that would be a legitimate replay, not a 409). A caller is either answered or inside the handler.
    let answered = 0;
    let inHandler = 0;
    let release: () => void = () => {};
    const everyoneIsPlaced = new Promise<void>((resolve) => {
      release = resolve;
    });
    const placed = () => {
      if (answered + inHandler === CALLERS) release();
    };
    const handler = vi.fn(async () => {
      inHandler += 1;
      placed();
      await everyoneIsPlaced;
      return new Response('{"status":"live"}', { status: 200, headers: { "content-type": "application/json" } });
    });
    const responses = await Promise.all(
      connections.map(async (c) => {
        const response = await createIdempotencyRunner({ store: createIdempotencyStore(c.db), now: () => new Date(), onHousekeepingError: () => {} })(
          { userId: USER, request: request("e2e", { a: 1 }), requestId: "r", required: true },
          handler,
        );
        answered += 1;
        placed();
        return response;
      }),
    );
    expect(handler).toHaveBeenCalledTimes(1);
    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(CALLERS - 1);

    const replay = await createIdempotencyRunner({ store: createIdempotencyStore(connections[0]!.db), now: () => new Date(), onHousekeepingError: () => {} })(
      { userId: USER, request: request("e2e", { a: 1 }), requestId: "r", required: true },
      handler,
    );
    expect(replay.status).toBe(200);
    expect(replay.headers.get("idempotent-replayed")).toBe("true");
    expect(await replay.json()).toEqual({ status: "live" });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
