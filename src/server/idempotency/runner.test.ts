import { describe, expect, it, vi } from "vitest";
import { IDEMPOTENCY_IN_FLIGHT_SECONDS, IDEMPOTENCY_KEY_TTL_HOURS } from "@/config/constants";
import { createBodySeal } from "@/server/idempotency/body-seal";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner, hashRequestBody } from "@/server/idempotency/runner";

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const T0 = new Date("2026-12-05T12:00:00.000Z");

function setup() {
  const store = new FakeIdempotencyStore();
  const clock = { now: T0 };
  const errors: unknown[] = [];
  const runner = createIdempotencyRunner({ store, now: () => clock.now, onHousekeepingError: (error) => errors.push(error) });
  return { store, clock, errors, runner };
}

const request = (path: string, body: unknown, key: string | null = "key-1") =>
  new Request(`https://app.example.com${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(key === null ? {} : { "idempotency-key": key }) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const created = (id: string) => new Response(JSON.stringify({ id }), { status: 201, headers: { "content-type": "application/json" } });
const call = (req: Request, required = true, userId = USER) => ({ userId, request: req, requestId: "req-1", required });
const bodyOf = async (response: Response) => (await response.json()) as { error?: { code: string; details?: { field: string; rule: string }[] } } & Record<string, unknown>;

describe("Idempotency-Key: required or optional", () => {
  it("answers 422 validation_error with field Idempotency-Key and rule required when it is missing and required, and does not run", async () => {
    const { runner } = setup();
    const run = vi.fn(async () => created("a"));
    const response = await runner(call(request("/api/v1/offers/x/publish", {}, null)), run);
    expect(response.status).toBe(422);
    expect((await bodyOf(response)).error?.details).toEqual([expect.objectContaining({ field: "Idempotency-Key", rule: "required" })]);
    expect(run).not.toHaveBeenCalled();
  });

  it("runs without a key when the endpoint does not require one (rebook), and stores nothing", async () => {
    const { runner, store } = setup();
    const run = vi.fn(async () => created("a"));
    const response = await runner(call(request("/api/v1/deals/x/rebook", {}, null), false), run);
    expect(response.status).toBe(201);
    expect(run).toHaveBeenCalledTimes(1);
    expect(store.rows.size).toBe(0);
  });

  it("an optional key, when sent, is honoured like a required one", async () => {
    const { runner } = setup();
    const run = vi.fn(async () => created("a"));
    await runner(call(request("/api/v1/deals/x/rebook", {}), false), run);
    const again = await runner(call(request("/api/v1/deals/x/rebook", {}), false), run);
    expect(again.headers.get("idempotent-replayed")).toBe("true");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it.each([["", "empty"], ["a b", "a space"], ["tab\there", "a tab"], ["clé", "a non-ASCII letter"], ["x".repeat(256), "256 characters"]])(
    "answers 422 format for a key that is %s",
    async (key) => {
      const { runner } = setup();
      const run = vi.fn(async () => created("a"));
      const response = await runner(call(request("/p", {}, key)), run);
      expect(response.status).toBe(422);
      expect((await bodyOf(response)).error?.details?.[0]).toMatchObject({ field: "Idempotency-Key", rule: "format" });
      expect(run).not.toHaveBeenCalled();
    },
  );

  it("accepts a UUID and a 255-character key", async () => {
    const { runner } = setup();
    for (const key of [crypto.randomUUID(), "k".repeat(255)]) {
      expect((await runner(call(request("/p", {}, key)), async () => created("a"))).status).toBe(201);
    }
  });
});

describe("Idempotency-Key: replay", () => {
  it("same key and same body replays the stored response and does not run the handler again", async () => {
    const { runner } = setup();
    const run = vi.fn(async () => created("first"));
    const first = await runner(call(request("/api/v1/offers/x/publish", { a: 1 })), run);
    const second = await runner(call(request("/api/v1/offers/x/publish", { a: 1 })), run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(second.status).toBe(first.status);
    expect(await second.json()).toEqual({ id: "first" });
    expect(second.headers.get("idempotent-replayed")).toBe("true");
    expect(first.headers.get("idempotent-replayed")).toBeNull();
    expect(second.headers.get("content-type")).toContain("application/json");
    expect(second.headers.get("cache-control")).toBe("private, no-store");
  });

  it("the first response is still readable by the caller after it was stored", async () => {
    const { runner } = setup();
    const first = await runner(call(request("/p", {})), async () => created("x"));
    expect(await first.json()).toEqual({ id: "x" });
  });

  it("key order and spacing in a JSON body do not make a request different", async () => {
    const { runner } = setup();
    const run = vi.fn(async () => created("a"));
    await runner(call(request("/p", '{"a":1,"b":{"c":2,"d":3}}')), run);
    const again = await runner(call(request("/p", '{ "b": { "d": 3, "c": 2 }, "a": 1 }')), run);
    expect(again.headers.get("idempotent-replayed")).toBe("true");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("replays a 200 as a 200 and a 201 as a 201", async () => {
    const { runner } = setup();
    const ok = await runner(call(request("/p", {}, "k200")), async () => new Response("{}", { status: 200 }));
    const replay = await runner(call(request("/p", {}, "k200")), async () => created("never"));
    expect([ok.status, replay.status]).toEqual([200, 200]);
  });

  it("an empty body is a body: the same key with no body replays, with one is refused", async () => {
    const { runner } = setup();
    const noBody = (key: string) => new Request("https://app.example.com/p", { method: "POST", headers: { "idempotency-key": key } });
    const run = vi.fn(async () => created("a"));
    await runner(call(noBody("k")), run);
    expect((await runner(call(noBody("k")), run)).headers.get("idempotent-replayed")).toBe("true");
    expect((await runner(call(request("/p", { x: 1 }, "k")), run)).status).toBe(422);
  });
});

describe("Idempotency-Key: same key, different body", () => {
  it("answers 422 validation_error (rule key_reused) and never runs the handler", async () => {
    const { runner } = setup();
    const run = vi.fn(async () => created("a"));
    await runner(call(request("/p", { a: 1 })), run);
    const response = await runner(call(request("/p", { a: 2 })), run);
    expect(response.status).toBe(422);
    const body = await bodyOf(response);
    expect(body.error?.code).toBe("validation_error");
    expect(body.error?.details?.[0]).toMatchObject({ field: "Idempotency-Key", rule: "key_reused" });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("a refused different-body request does not change what the first key replays", async () => {
    const { runner } = setup();
    await runner(call(request("/p", { a: 1 })), async () => created("first"));
    await runner(call(request("/p", { a: 2 })), async () => created("second"));
    const replay = await runner(call(request("/p", { a: 1 })), async () => created("third"));
    expect(await replay.json()).toEqual({ id: "first" });
  });
});

describe("Idempotency-Key: scope is user + route + key", () => {
  it("the same key on another route is a separate request", async () => {
    const { runner } = setup();
    const run = vi.fn(async () => created("a"));
    await runner(call(request("/api/v1/offers/AAA/publish", {})), run);
    const other = await runner(call(request("/api/v1/offers/BBB/publish", {})), run);
    expect(other.headers.get("idempotent-replayed")).toBeNull();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("the same key from another user is a separate request and never sees the first user's response", async () => {
    const { runner } = setup();
    await runner(call(request("/p", {}), true, USER), async () => created("mine"));
    const other = await runner(call(request("/p", {}), true, OTHER), async () => created("theirs"));
    expect(await other.json()).toEqual({ id: "theirs" });
    expect(other.headers.get("idempotent-replayed")).toBeNull();
  });

  it("the query string is not part of the route", async () => {
    const { runner } = setup();
    const run = vi.fn(async () => created("a"));
    await runner(call(request("/p?x=1", {})), run);
    expect((await runner(call(request("/p?x=2", {})), run)).headers.get("idempotent-replayed")).toBe("true");
  });
});

describe("Idempotency-Key: a request still in flight", () => {
  it("answers 409 state_conflict (rule in_progress) while the first request is running", async () => {
    const { runner } = setup();
    let release!: () => void;
    const slow = runner(call(request("/p", {})), () => new Promise<Response>((resolve) => { release = () => resolve(created("a")); }));
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = await runner(call(request("/p", {})), async () => created("b"));
    expect(second.status).toBe(409);
    const body = await bodyOf(second);
    expect(body.error?.code).toBe("state_conflict");
    expect(body.error?.details?.[0]).toMatchObject({ field: "Idempotency-Key", rule: "in_progress" });
    release();
    expect((await slow).status).toBe(201);
  });

  it("two simultaneous requests with one key run the handler once", async () => {
    const { runner } = setup();
    const run = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return created("a");
    });
    const results = await Promise.all([runner(call(request("/p", {})), run), runner(call(request("/p", {})), run)]);
    expect(run).toHaveBeenCalledTimes(1);
    expect(results.map((response) => response.status).sort()).toEqual([201, 409]);
  });

  it("a request older than the in-flight limit is dead: the next one takes the key over", async () => {
    const { runner, clock } = setup();
    runner(call(request("/p", {})), () => new Promise<Response>(() => {}));
    await new Promise((resolve) => setTimeout(resolve, 0));
    clock.now = new Date(T0.getTime() + (IDEMPOTENCY_IN_FLIGHT_SECONDS + 1) * 1000);
    const run = vi.fn(async () => created("b"));
    const response = await runner(call(request("/p", {})), run);
    expect(response.status).toBe(201);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("a request just inside the in-flight limit is still alive", async () => {
    const { runner, clock } = setup();
    runner(call(request("/p", {})), () => new Promise<Response>(() => {}));
    await new Promise((resolve) => setTimeout(resolve, 0));
    clock.now = new Date(T0.getTime() + (IDEMPOTENCY_IN_FLIGHT_SECONDS - 1) * 1000);
    expect((await runner(call(request("/p", {})), async () => created("b"))).status).toBe(409);
  });
});

describe("Idempotency-Key: expiry after 24 hours", () => {
  it("replays at 23h59m and runs again at 24h", async () => {
    const { runner, clock } = setup();
    const run = vi.fn(async () => created("a"));
    await runner(call(request("/p", {})), run);

    clock.now = new Date(T0.getTime() + IDEMPOTENCY_KEY_TTL_HOURS * 3_600_000 - 60_000);
    expect((await runner(call(request("/p", {})), run)).headers.get("idempotent-replayed")).toBe("true");

    clock.now = new Date(T0.getTime() + IDEMPOTENCY_KEY_TTL_HOURS * 3_600_000);
    const later = await runner(call(request("/p", {})), run);
    expect(later.headers.get("idempotent-replayed")).toBeNull();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("an expired key may be reused with a different body", async () => {
    const { runner, clock } = setup();
    await runner(call(request("/p", { a: 1 })), async () => created("a"));
    clock.now = new Date(T0.getTime() + IDEMPOTENCY_KEY_TTL_HOURS * 3_600_000 + 1);
    expect((await runner(call(request("/p", { a: 2 })), async () => created("b"))).status).toBe(201);
  });

  it("purges expired keys when it takes a new one", async () => {
    const { runner, store, clock } = setup();
    await runner(call(request("/p", {}, "old")), async () => created("a"));
    clock.now = new Date(T0.getTime() + IDEMPOTENCY_KEY_TTL_HOURS * 3_600_000 + 1000);
    await runner(call(request("/p", {}, "new")), async () => created("b"));
    expect([...store.rows.keys()].some((id) => id.endsWith("|old"))).toBe(false);
  });
});

describe("Idempotency-Key: failures free the key", () => {
  it.each([[400], [403], [404], [409], [422], [429], [500], [503]])("a %i response is not stored; the same key can be retried", async (status) => {
    const { runner, store } = setup();
    const run = vi.fn(async () => new Response("{}", { status }));
    await runner(call(request("/p", {})), run);
    expect(store.rows.size).toBe(0);
    await runner(call(request("/p", {})), run);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("after a refused request the client can fix the body and use the same key", async () => {
    const { runner } = setup();
    await runner(call(request("/p", { bad: true })), async () => new Response("{}", { status: 422 }));
    expect((await runner(call(request("/p", { good: true })), async () => created("a"))).status).toBe(201);
  });

  it("a handler that throws frees the key and rethrows", async () => {
    const { runner, store } = setup();
    await expect(runner(call(request("/p", {})), async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    expect(store.rows.size).toBe(0);
  });

  it("if storing the response fails, the client still gets its response and the failure is reported", async () => {
    const { runner, store, errors } = setup();
    store.failComplete = new Error("db down");
    const response = await runner(call(request("/p", {})), async () => created("a"));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: "a" });
    expect(errors).toHaveLength(1);
  });
});

describe("hashRequestBody", () => {
  it("is stable, hex SHA-256, and differs for different bodies", () => {
    expect(hashRequestBody('{"a":1}')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashRequestBody('{"a":1}')).toBe(hashRequestBody('{ "a" : 1 }'));
    expect(hashRequestBody('{"a":1}')).not.toBe(hashRequestBody('{"a":2}'));
  });

  it("hashes text that is not JSON as it is", () => {
    expect(hashRequestBody("not json")).not.toBe(hashRequestBody("not json "));
    expect(hashRequestBody("")).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("Idempotency-Key: a response that carries a credential (B-1)", () => {
  const PRIVATE = JSON.stringify({ private_link_path: "/invite/SECRETTOKENSECRETTOKENSECRETTOKENSECRETTOK" });
  const withLink = () => new Response(PRIVATE, { status: 201, headers: { "content-type": "application/json" } });

  it("stores the response sealed, never as plain text, and still replays the original body", async () => {
    const { runner, store } = setup();
    const seal = createBodySeal(["runner", "seal", "value"].join("-").padEnd(32, "x"));
    const first = await runner({ ...call(request("/api/v1/x", {})), seal }, async () => withLink());
    expect(await first.text()).toBe(PRIVATE);
    const stored = [...store.rows.values()].map((row) => row.response?.body ?? "").join("|");
    expect(stored).not.toContain("SECRETTOKEN");
    expect(stored).not.toContain("private_link_path");

    const run = vi.fn(async () => withLink());
    const replay = await runner({ ...call(request("/api/v1/x", {})), seal }, run);
    expect(run).not.toHaveBeenCalled();
    expect(await replay.text()).toBe(PRIVATE);
    expect(replay.headers.get("idempotent-replayed")).toBe("true");
  });

  it("refuses to guess when the stored body can no longer be opened (secret changed)", async () => {
    const { runner } = setup();
    await runner({ ...call(request("/api/v1/x", {})), seal: createBodySeal(["old", "test", "value"].join("-").padEnd(32, "x")) }, async () => withLink());
    const replay = await runner({ ...call(request("/api/v1/x", {})), seal: createBodySeal(["new", "test", "value"].join("-").padEnd(32, "x")) }, async () => withLink());
    expect(replay.status).toBe(409);
    expect(await replay.text()).not.toContain("SECRETTOKEN");
  });

  it("keys the claim by the given route scope, not by a path that carries a token", async () => {
    const { runner, store } = setup();
    await runner({ ...call(request("/api/v1/invites/TOKENINPATHTOKENINPATH/accept", {})), routeScope: "/api/v1/invites/accept/abc123" }, async () => created("a"));
    expect([...store.rows.keys()].join("|")).not.toContain("TOKENINPATH");
    expect([...store.rows.keys()].join("|")).toContain("/api/v1/invites/accept/abc123");
  });
});
