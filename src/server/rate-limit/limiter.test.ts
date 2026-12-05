import { describe, expect, it, vi } from "vitest";
import { consumeLimit, type LimiterDeps } from "@/server/rate-limit/limiter";
import type { RateLimitStore } from "@/server/rate-limit/store";

const HOUR = 60 * 60 * 1000;
const SECRET = "s".repeat(32);

function fakeStore() {
  const counts = new Map<string, number>();
  const purges: Date[] = [];
  const store: RateLimitStore = {
    async increment(key, windowStart) {
      const id = `${key}|${windowStart.toISOString()}`;
      const count = (counts.get(id) ?? 0) + 1;
      counts.set(id, count);
      return { count, created: count === 1 };
    },
    async purgeBefore(before) {
      purges.push(before);
    },
  };
  return { store, purges };
}

function deps(overrides: Partial<LimiterDeps> = {}): LimiterDeps & { purges: Date[] } {
  const { store, purges } = fakeStore();
  return {
    store,
    secret: SECRET,
    now: () => new Date("2026-12-04T10:30:00.000Z"),
    retentionMs: 48 * HOUR,
    onPurgeError: () => undefined,
    ...overrides,
    purges,
  } as LimiterDeps & { purges: Date[] };
}

const request = { scope: "signin_email", value: "a@b.co", limit: 3, windowMs: HOUR };

describe("consumeLimit", () => {
  it("allows the first `limit` requests and reports the remaining count", async () => {
    const d = deps();
    await expect(consumeLimit(d, request)).resolves.toEqual({ allowed: true, remaining: 2 });
    await expect(consumeLimit(d, request)).resolves.toEqual({ allowed: true, remaining: 1 });
    await expect(consumeLimit(d, request)).resolves.toEqual({ allowed: true, remaining: 0 });
  });

  it("blocks the request after the limit and says when to retry", async () => {
    const d = deps();
    for (let i = 0; i < 3; i += 1) await consumeLimit(d, request);
    const decision = await consumeLimit(d, request);
    expect(decision).toEqual({ allowed: false, retryAfterSeconds: 1800 });
  });

  it("keeps counting past the limit, so a retry inside the window stays blocked", async () => {
    const d = deps();
    for (let i = 0; i < 5; i += 1) await consumeLimit(d, request);
    await expect(consumeLimit(d, request)).resolves.toMatchObject({ allowed: false });
  });

  it("starts a fresh counter in the next window", async () => {
    let now = new Date("2026-12-04T10:59:00.000Z");
    const d = deps({ now: () => now });
    for (let i = 0; i < 3; i += 1) await consumeLimit(d, request);
    await expect(consumeLimit(d, request)).resolves.toMatchObject({ allowed: false });

    now = new Date("2026-12-04T11:00:00.000Z");
    await expect(consumeLimit(d, request)).resolves.toEqual({ allowed: true, remaining: 2 });
  });

  it("does not share a counter between values or scopes", async () => {
    const d = deps();
    for (let i = 0; i < 3; i += 1) await consumeLimit(d, { ...request, value: "a@b.co" });
    await expect(consumeLimit(d, { ...request, value: "c@d.co" })).resolves.toMatchObject({ allowed: true });
    await expect(consumeLimit(d, { ...request, scope: "signin_ip" })).resolves.toMatchObject({ allowed: true });
  });

  it("purges old rows once per key per window, not on every request", async () => {
    const d = deps();
    for (let i = 0; i < 3; i += 1) await consumeLimit(d, request);
    expect(d.purges).toHaveLength(1);
    expect(d.purges[0]?.toISOString()).toBe("2026-12-02T10:30:00.000Z");
  });

  it("does not block the request when the purge fails, and reports it", async () => {
    const onPurgeError = vi.fn();
    const { store } = fakeStore();
    const d = deps({
      store: {
        increment: store.increment,
        purgeBefore: async () => {
          throw new Error("deadlock");
        },
      },
      onPurgeError,
    });
    await expect(consumeLimit(d, request)).resolves.toEqual({ allowed: true, remaining: 2 });
    expect(onPurgeError).toHaveBeenCalledOnce();
  });

  it("propagates a store failure, so the caller can fail closed", async () => {
    const d = deps({
      store: {
        increment: async () => {
          throw new Error("database down");
        },
        purgeBefore: async () => undefined,
      },
    });
    await expect(consumeLimit(d, request)).rejects.toThrow("database down");
  });

  it("refuses a limit that cannot be counted", async () => {
    const d = deps();
    await expect(consumeLimit(d, { ...request, limit: 0 })).rejects.toThrow(RangeError);
  });
});
