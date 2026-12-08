import { createDecipheriv, createHash, hkdfSync } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { INVITE_MAX_SENDS, INVITE_RESEND_COOLDOWN_MINUTES, INVITE_TOKEN_LOOKUPS_PER_IP_PER_MINUTE, INVITE_TTL_DAYS } from "@/config/constants";
import { createBodySeal } from "@/server/idempotency/body-seal";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createInviteHandlers } from "@/server/invites/handlers";
import { createDrizzleInviteRepository } from "@/server/invites/repository.drizzle";
import type { InviteRepository } from "@/server/invites/repository";
import { createInviteService } from "@/server/invites/service";
import { hashInviteeEmail, newInviteToken } from "@/server/invites/token";
import { makeOfferRow, makeStartup, USER_A, USER_B } from "@/server/offers/fake-repository.test-utils";
import { consumeLimit } from "@/server/rate-limit/limiter";
import { createRateLimitStore } from "@/server/rate-limit/repository.drizzle";

// QA, independent of Backend's own invite tests. Real Postgres as bp_app, through the real HTTP handlers.
// Source: ADR-034 (proposed) sections 2.3, 2.5, 4, 6 and the founder decision of 5 Dec 2026 (invite-first).
// What each test proves is in its name; a failing test here is a defect report, not a flaky test.

const ORIGIN = "https://app.example.com";
const SECRET = "x".repeat(40);
const LIMIT_SECRET = "y".repeat(40);
const DAY = 86_400_000;
const FOUNDER_B = "99999999-9999-4999-8999-999999999999";
const USER_C = "33333333-3333-4333-8333-333333333333";
const USER_D = "44444444-4444-4444-8444-444444444444";
const USER_E = "55555555-5555-4555-8555-555555555550";
const STARTUP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OFFER_A = "55555555-5555-4555-8555-555555555551";
const OFFER_B = "55555555-5555-4555-8555-555555555552";
const OFFER_ONE = "55555555-5555-4555-8555-555555555553";
const ACCEPT = { display_name: "Bea Creator", adult_attested: true };

let clock = new Date("2026-12-05T12:00:10.000Z");
let database: TestDatabase;
let owner: Connection;
let app: Connection;
let racers: Connection[] = [];
let ids = 0;
let keys = 0;
let ipCounter = 0;
let lastToken = "";
let lookups = 0;
let suffixes = 0;
const newId = () => `66666666-6666-4666-8666-${String(++ids).padStart(12, "0")}`;
const store = new FakeIdempotencyStore();
const freshIp = () => `198.51.100.${(++ipCounter % 250) + 1}`;

function countingRepo(connection: Connection): InviteRepository {
  const base = createDrizzleInviteRepository(connection.db);
  return new Proxy(base, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver) as unknown;
      if (prop === "findByTokenHash" && typeof value === "function") {
        return (...args: unknown[]) => {
          lookups += 1;
          return (value as (...a: unknown[]) => unknown).apply(target, args);
        };
      }
      return value;
    },
  });
}

function build(connection: Connection) {
  const service = createInviteService({
    repo: countingRepo(connection),
    now: () => clock,
    newId,
    newToken: () => {
      lastToken = newInviteToken();
      return lastToken;
    },
    hashSecret: SECRET,
    randomSuffix: () => `q${(++suffixes).toString(36).padStart(3, "0")}`,
  });
  const handlers = createInviteHandlers({
    service,
    getUserId: async (request) => request.headers.get("x-test-user"),
    appOrigin: ORIGIN,
    idempotency: createIdempotencyRunner({ store, now: () => clock, onHousekeepingError: () => {} }),
    limit: (request) =>
      consumeLimit(
        { store: createRateLimitStore(connection.db), secret: LIMIT_SECRET, now: () => clock, retentionMs: 2 * DAY, onPurgeError: () => {} },
        request,
      ),
    hashAddress: (email) => hashInviteeEmail(SECRET, email),
    sealResponse: createBodySeal(SECRET),
    sendSignInLink: async () => {},
    defer: () => {},
  });
  return { service, handlers };
}

type Call = { user?: string | null; body?: unknown; key?: string; ip?: string; method?: string };
function request(path: string, call: Call = {}): Request {
  const headers: Record<string, string> = {
    origin: ORIGIN,
    "x-forwarded-for": call.ip ?? freshIp(),
    "idempotency-key": call.key ?? `qa-${++keys}`,
  };
  if (call.user) headers["x-test-user"] = call.user;
  if (call.body !== undefined) headers["content-type"] = "application/json";
  return new Request(`${ORIGIN}${path}`, { method: call.method ?? "POST", headers, body: call.body === undefined ? undefined : JSON.stringify(call.body) });
}

function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !/request/i.test(key)).map(([key, inner]) => [key, scrub(inner)]));
  }
  return value;
}
// Status, body without the per-request id, and the two headers that matter for a credential in a URL.
async function shape(response: Response) {
  const text = await response.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // not JSON: compare the text
  }
  return { status: response.status, body: scrub(body), cache: response.headers.get("cache-control"), referrer: response.headers.get("referrer-policy") };
}

const rows = async (sql: string, params: unknown[] = []) => (await owner.client.query(sql, params)).rows;
const count = async (sql: string, params: unknown[] = []) => Number((await rows(sql, params))[0]?.n ?? 0);

// Creates through the service: the founder endpoint is rate limited per founder per day, which is tested elsewhere.
// An offer holds at most MAX_SLOTS_PER_OFFER (10) creators, so invites are spread over offers made on demand.
let spread = 0;
async function invite(email: string, offer?: string, founder = USER_A): Promise<{ id: string; token: string; offer: string }> {
  let target = offer;
  if (target === undefined) {
    const n = Math.floor(spread++ / 5);
    if (n === 0) target = OFFER_A;
    else {
      target = `55555555-5555-4555-8555-5555555560${String(n).padStart(2, "0")}`;
      await owner.db.insert(offers).values(makeOfferRow({ id: target, slug: `spread-${n}-abcd`, status: "live", slotsTotal: 10 })).onConflictDoNothing();
    }
  }
  const { service } = build(app);
  const result = await service.createInvite(founder, target, { email, note: null, promo_code: null }, `qa-${++keys}`);
  if (!result.ok) throw new Error(`invite for ${email} failed: ${result.code} ${result.message}`);
  return { id: result.value.invite_id, token: lastToken, offer: target };
}

async function addUser(id: string, email: string) {
  await owner.db.insert(users).values({ id, email });
}

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  racers = await Promise.all(Array.from({ length: 20 }, () => database.app()));
  await addUser(USER_A, "founder-a@example.com");
  await addUser(FOUNDER_B, "founder-b@example.com");
  await addUser(USER_B, "bea@example.com");
  await addUser(USER_C, "cy@example.com");
  await addUser(USER_D, "dee@example.com");
  await addUser(USER_E, "eli@example.com");
  await owner.db.insert(startups).values(makeStartup());
  await owner.db.insert(startups).values(makeStartup({ id: STARTUP_B, ownerUserId: FOUNDER_B, slug: "other-co", name: "Other Co" }));
  await owner.db.insert(offers).values(makeOfferRow({ id: OFFER_A, slug: "a-offer-abcd", status: "live", slotsTotal: 10 }));
  await owner.db.insert(offers).values(makeOfferRow({ id: OFFER_B, slug: "b-offer-abcd", status: "live", slotsTotal: 3, startupId: STARTUP_B }));
  await owner.db.insert(offers).values(makeOfferRow({ id: OFFER_ONE, slug: "one-offer-abcd", status: "live", slotsTotal: 1 }));
});

afterAll(async () => {
  await Promise.all(racers.map((c) => c.close()));
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("token guessing", () => {
  const MALFORMED = ["", "a", "short", "x".repeat(21), "x".repeat(23), "x".repeat(10_000), "abcdefghijklmnopqrstu!", "abcdefghijklmnopqrstu ", "../../../etc/passwd", "'; drop table deal_invites;--", "%00%00%00%00%00%00%00%00%00%00%00", "ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶ"];

  it("a well-formed token nobody issued answers exactly like a malformed one, on all four token endpoints", async () => {
    const { handlers } = build(app);
    const calls = (token: string) => [
      () => handlers.view(request(`/api/v1/invites/${token}`, { method: "GET" }), token),
      () => handlers.accept(request(`/api/v1/invites/${token}/accept`, { user: USER_B, body: ACCEPT }), token),
      () => handlers.decline(request(`/api/v1/invites/${token}/decline`), token),
      () => handlers.stop(request(`/api/v1/invites/${token}/stop`), token),
    ];
    const reference = await Promise.all(calls(newInviteToken()).map(async (call) => shape(await call())));
    for (const status of reference) expect(status.status, JSON.stringify(status)).toBe(404);
    for (const bad of MALFORMED) {
      const got = await Promise.all(calls(bad).map(async (call) => shape(await call())));
      expect(got, JSON.stringify(bad.slice(0, 30))).toEqual(reference);
    }
  });

  it("a malformed token never reaches the database lookup", async () => {
    const { handlers } = build(app);
    const before = lookups;
    for (const bad of MALFORMED) {
      await handlers.view(request(`/api/v1/invites/${bad}`, { method: "GET" }), bad);
      await handlers.decline(request(`/api/v1/invites/${bad}/decline`), bad);
      await handlers.accept(request(`/api/v1/invites/${bad}/accept`, { user: USER_B, body: ACCEPT }), bad);
    }
    expect(lookups).toBe(before);
    await handlers.view(request("/api/v1/invites/x", { method: "GET" }), newInviteToken());
    expect(lookups).toBe(before + 1);
  });

  it("generated tokens are url-safe and 20,000 of them never collide", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20_000; i += 1) {
      const token = newInviteToken();
      expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
      seen.add(token);
    }
    expect(seen.size).toBe(20_000);
  });

  // Founder ruling 7 Dec 2026: 256-bit token (32 random bytes, 43 base64url characters) and a 7-day expiry.
  // The numbers here are written out, not read from constants.ts, so a wrong constant cannot agree with itself.
  it("RULING: tokens are 256-bit: 43 url-safe characters", () => {
    for (let i = 0; i < 100; i += 1) expect(newInviteToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("RULING: an invite lives 7 days", () => {
    expect(INVITE_TTL_DAYS).toBe(7);
  });

  it("each client address gets the configured number of lookups a minute, then 429 with Retry-After; another address is unaffected", async () => {
    const { handlers } = build(app);
    const ip = "203.0.113.77";
    const token = newInviteToken();
    for (let i = 0; i < INVITE_TOKEN_LOOKUPS_PER_IP_PER_MINUTE; i += 1) {
      const response = await handlers.view(request(`/api/v1/invites/${token}`, { method: "GET", ip }), token);
      expect(response.status, `lookup ${i + 1}`).toBe(404);
    }
    const blocked = await handlers.view(request(`/api/v1/invites/${token}`, { method: "GET", ip }), token);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await blocked.text()).not.toContain(token);
    // The same budget covers decline, stop and accept: a guesser cannot switch endpoints to get more tries.
    expect((await handlers.decline(request(`/api/v1/invites/${token}/decline`, { ip }), token)).status).toBe(429);
    expect((await handlers.stop(request(`/api/v1/invites/${token}/stop`, { ip }), token)).status).toBe(429);
    expect((await handlers.accept(request(`/api/v1/invites/${token}/accept`, { ip, user: USER_B, body: ACCEPT }), token)).status).toBe(429);
    expect((await handlers.view(request(`/api/v1/invites/${token}`, { method: "GET", ip: "203.0.113.78" }), token)).status).toBe(404);
  });
});

describe("dead tokens all look the same (expired, revoked, declined, accepted by someone else, unknown)", () => {
  it("revoked, declined and already-accepted tokens answer like an unknown token for view, accept, decline and stop", async () => {
    const { handlers } = build(app);
    const revoked = await invite("revoked@example.com");
    expect((await handlers.revoke(request(`/api/v1/offers/${revoked.offer}/invites/${revoked.id}/revoke`, { user: USER_A }), revoked.offer, revoked.id)).status).toBe(200);
    const declined = await invite("declined@example.com");
    expect((await handlers.decline(request(`/api/v1/invites/${declined.token}/decline`), declined.token)).status).toBe(200);
    const taken = await invite("eli@example.com");
    expect((await handlers.accept(request(`/api/v1/invites/${taken.token}/accept`, { user: USER_E, body: ACCEPT }), taken.token)).status).toBe(201);

    const probe = async (token: string) => [
      await shape(await handlers.view(request(`/api/v1/invites/${token}`, { method: "GET" }), token)),
      await shape(await handlers.accept(request(`/api/v1/invites/${token}/accept`, { user: USER_D, body: ACCEPT }), token)),
      await shape(await handlers.decline(request(`/api/v1/invites/${token}/decline`), token)),
      await shape(await handlers.stop(request(`/api/v1/invites/${token}/stop`), token)),
    ];
    const unknown = await probe(newInviteToken());
    for (const [name, token] of [["revoked", revoked.token], ["declined", declined.token], ["accepted by another user", taken.token]] as const) {
      expect(await probe(token), name).toEqual(unknown);
    }
  });

  it("an expired token answers like an unknown one, and a token is open until exactly its expiry instant", async () => {
    const { handlers } = build(app);
    const made = await invite("late@example.com");
    const expiresAt = new Date((await rows("select expires_at from deal_invites where id=$1", [made.id]))[0]!.expires_at as string);
    expect(expiresAt.getTime() - clock.getTime()).toBe(INVITE_TTL_DAYS * DAY);
    const saved = clock;
    try {
      clock = new Date(expiresAt.getTime() - 1);
      expect((await handlers.view(request(`/api/v1/invites/${made.token}`, { method: "GET" }), made.token)).status).toBe(200);
      clock = new Date(expiresAt.getTime());
      const atExpiry = await shape(await handlers.view(request(`/api/v1/invites/${made.token}`, { method: "GET" }), made.token));
      const unknown = await shape(await handlers.view(request("/api/v1/invites/x", { method: "GET" }), newInviteToken()));
      expect(atExpiry).toEqual(unknown);
      await addUser("77777777-7777-4777-8777-777777777777", "late@example.com");
      const tooLate = await shape(await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: "77777777-7777-4777-8777-777777777777", body: ACCEPT }), made.token));
      expect(tooLate.status).toBe(404);
      expect(await count("select count(*)::int n from deals d join creators c on c.id=d.creator_id where c.user_id=$1", ["77777777-7777-4777-8777-777777777777"])).toBe(0);
    } finally {
      clock = saved;
    }
  });

  it("opening the page never uses the token up: any number of views, then accept still works", async () => {
    const { handlers } = build(app);
    const made = await invite("cy@example.com");
    for (let i = 0; i < 5; i += 1) expect((await handlers.view(request(`/api/v1/invites/${made.token}`, { method: "GET" }), made.token)).status).toBe(200);
    expect((await rows("select status from deal_invites where id=$1", [made.id]))[0]!.status).toBe("pending");
    expect((await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: USER_C, body: ACCEPT }), made.token)).status).toBe(201);
  });

  it("a live invite's answer is never cached, sends no referrer and sets no cookie", async () => {
    const { handlers } = build(app);
    const made = await invite("headers@example.com");
    const live = await handlers.view(request(`/api/v1/invites/${made.token}`, { method: "GET" }), made.token);
    expect(live.status).toBe(200);
    expect(live.headers.get("cache-control") ?? "(missing)").toMatch(/no-store/);
    expect(live.headers.get("referrer-policy")).toBe("no-referrer");
    expect(live.headers.get("set-cookie")).toBeNull();
  });

  // The token is a credential in the URL path: every not-open answer is also no-store and no-referrer, and says the same thing.
  it("every not-open outcome (unknown, malformed, expired, revoked, declined, accepted, suppressed) is 404 with no-store and no-referrer, and the same body", async () => {
    const { handlers } = build(app);
    const view = (token: string) => handlers.view(request(`/api/v1/invites/${token}`, { method: "GET" }), token);
    const revoked = await invite("nh-revoked@example.com");
    expect((await handlers.revoke(request(`/api/v1/offers/${revoked.offer}/invites/${revoked.id}/revoke`, { user: USER_A }), revoked.offer, revoked.id)).status).toBe(200);
    const declined = await invite("nh-declined@example.com");
    expect((await handlers.decline(request(`/api/v1/invites/${declined.token}/decline`), declined.token)).status).toBe(200);
    const taken = await invite("nh-taken@example.com");
    await addUser("88888888-8888-4888-8888-888888888803", "nh-taken@example.com");
    expect((await handlers.accept(request(`/api/v1/invites/${taken.token}/accept`, { user: "88888888-8888-4888-8888-888888888803", body: ACCEPT }), taken.token)).status).toBe(201);
    const suppressed = await invite("nh-suppressed@example.com");
    expect((await handlers.stop(request(`/api/v1/invites/${suppressed.token}/stop`), suppressed.token)).status).toBe(200);
    expect(await count("select count(*)::int n from invite_suppressions s join deal_invites d on d.invitee_email_hash=s.email_hash where d.id=$1", [suppressed.id])).toBe(1);
    const lapsing = await invite("nh-expired@example.com");
    const expiresAt = new Date((await rows("select expires_at from deal_invites where id=$1", [lapsing.id]))[0]!.expires_at as string);

    const outcomes: Array<[string, Response]> = [
      ["unknown", await view(newInviteToken())],
      ["malformed", await view("x")],
      ["revoked", await view(revoked.token)],
      ["declined", await view(declined.token)],
      ["accepted by someone else", await view(taken.token)],
      ["suppressed", await view(suppressed.token)],
    ];
    const saved = clock;
    try {
      clock = new Date(expiresAt.getTime());
      outcomes.push(["expired", await view(lapsing.token)]);
    } finally {
      clock = saved;
    }
    const reference = await shape(outcomes[0]![1].clone());
    expect(reference.status).toBe(404);
    for (const [name, response] of outcomes) {
      expect(response.status, name).toBe(404);
      expect(response.headers.get("cache-control") ?? "(missing)", name).toMatch(/no-store/);
      expect(response.headers.get("referrer-policy"), name).toBe("no-referrer");
      expect(response.headers.get("set-cookie"), name).toBeNull();
      expect(await shape(response), name).toEqual(reference);
    }
  });
});

describe("replay", () => {
  it("accepting twice gives the same deal back, creates one deal, and says created only once", async () => {
    const { handlers } = build(app);
    const made = await invite("bea@example.com");
    const first = await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: USER_B, body: ACCEPT }), made.token);
    const second = await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: USER_B, body: ACCEPT }), made.token);
    expect([first.status, second.status]).toEqual([201, 200]);
    const [a, b] = [(await first.json()) as { deal_id: string }, (await second.json()) as { deal_id: string }];
    expect(b.deal_id).toBe(a.deal_id);
    expect(await count("select count(*)::int n from deals where id=$1", [a.deal_id])).toBe(1);
    expect((await rows("select status from deals where id=$1", [a.deal_id]))[0]!.status).toBe("awaiting_confirmation");
  });

  it("a retry with the same Idempotency-Key returns the first answer and still makes one deal", async () => {
    const { handlers } = build(app);
    const made = await invite("dee@example.com");
    const key = "same-key-for-both-taps";
    const first = await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: USER_D, body: ACCEPT, key }), made.token);
    const retry = await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: USER_D, body: ACCEPT, key }), made.token);
    expect(first.status).toBe(201);
    expect(retry.status).toBe(201);
    expect(await retry.json()).toEqual(await first.json());
    expect(await count("select count(*)::int n from deal_invites where id=$1 and status='accepted'", [made.id])).toBe(1);
  });

  it("declining after accepting does not undo the deal, and accepting after declining makes none", async () => {
    const { handlers } = build(app);
    const accepted = await invite("accepted-then-declined@example.com");
    await addUser("88888888-8888-4888-8888-888888888801", "accepted-then-declined@example.com");
    const ok = await handlers.accept(request(`/api/v1/invites/${accepted.token}/accept`, { user: "88888888-8888-4888-8888-888888888801", body: ACCEPT }), accepted.token);
    const deal = ((await ok.json()) as { deal_id: string }).deal_id;
    expect((await handlers.decline(request(`/api/v1/invites/${accepted.token}/decline`), accepted.token)).status).toBe(404);
    expect(await count("select count(*)::int n from deals where id=$1 and status='awaiting_confirmation'", [deal])).toBe(1);

    const declined = await invite("declined-then-accepted@example.com");
    await addUser("88888888-8888-4888-8888-888888888802", "declined-then-accepted@example.com");
    expect((await handlers.decline(request(`/api/v1/invites/${declined.token}/decline`), declined.token)).status).toBe(200);
    const late = await handlers.accept(request(`/api/v1/invites/${declined.token}/accept`, { user: "88888888-8888-4888-8888-888888888802", body: ACCEPT }), declined.token);
    expect(late.status).toBe(404);
    expect(await count("select count(*)::int n from deals d join creators c on c.id=d.creator_id where c.user_id=$1", ["88888888-8888-4888-8888-888888888802"])).toBe(0);
  });

  it("resend kills the old link and the new one works; a revoked invite cannot be resent; the send cap and cooldown hold", async () => {
    const { handlers } = build(app);
    const made = await invite("resend@example.com");
    const earlier = clock;
    try {
      clock = new Date(clock.getTime() + (INVITE_RESEND_COOLDOWN_MINUTES + 1) * 60_000);
      const resent = await handlers.resend(request(`/api/v1/offers/${made.offer}/invites/${made.id}/resend`, { user: USER_A }), made.offer, made.id);
      expect(resent.status).toBe(200);
      const fresh = lastToken;
      expect(fresh).not.toBe(made.token);
      expect((await handlers.view(request(`/api/v1/invites/${made.token}`, { method: "GET" }), made.token)).status).toBe(404);
      expect((await handlers.view(request(`/api/v1/invites/${fresh}`, { method: "GET" }), fresh)).status).toBe(200);

      const tooSoon = await handlers.resend(request(`/api/v1/offers/${made.offer}/invites/${made.id}/resend`, { user: USER_A }), made.offer, made.id);
      expect(tooSoon.status, "inside the cooldown").toBeGreaterThanOrEqual(400);

      let last = 200;
      for (let i = 0; i < INVITE_MAX_SENDS + 1 && last < 400; i += 1) {
        clock = new Date(clock.getTime() + (INVITE_RESEND_COOLDOWN_MINUTES + 1) * 60_000);
        last = (await handlers.resend(request(`/api/v1/offers/${made.offer}/invites/${made.id}/resend`, { user: USER_A }), made.offer, made.id)).status;
      }
      expect(last, "past the send cap").toBeGreaterThanOrEqual(400);
      expect(Number((await rows("select send_count from deal_invites where id=$1", [made.id]))[0]!.send_count)).toBeLessThanOrEqual(INVITE_MAX_SENDS);

      const gone = await invite("resend-revoked@example.com");
      await handlers.revoke(request(`/api/v1/offers/${gone.offer}/invites/${gone.id}/revoke`, { user: USER_A }), gone.offer, gone.id);
      clock = new Date(clock.getTime() + (INVITE_RESEND_COOLDOWN_MINUTES + 1) * 60_000);
      const revokedResend = await handlers.resend(request(`/api/v1/offers/${gone.offer}/invites/${gone.id}/resend`, { user: USER_A }), gone.offer, gone.id);
      expect(revokedResend.status).toBeGreaterThanOrEqual(400);
      expect((await handlers.view(request(`/api/v1/invites/${lastToken}`, { method: "GET" }), lastToken)).status).toBe(404);
    } finally {
      clock = earlier;
    }
  });
});

describe("address lock", () => {
  it("the verified address decides: case does not matter, a plus-alias, another person or a different domain are refused, and nothing is created", async () => {
    const { handlers } = build(app);
    await addUser("88888888-8888-4888-8888-888888888810", "Mixed.Case@Example.com");
    await addUser("88888888-8888-4888-8888-888888888811", "mixed.case+news@example.com");
    await addUser("88888888-8888-4888-8888-888888888812", "mixed.case@example.org");
    const made = await invite("mixed.case@example.com");
    for (const wrong of ["88888888-8888-4888-8888-888888888811", "88888888-8888-4888-8888-888888888812", USER_E]) {
      const refused = await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: wrong, body: ACCEPT }), made.token);
      expect(refused.status, wrong).toBe(403);
      const text = await refused.text();
      expect(text).not.toContain("mixed.case@example.com");
    }
    expect((await rows("select status from deal_invites where id=$1", [made.id]))[0]!.status).toBe("pending");
    const right = await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: "88888888-8888-4888-8888-888888888810", body: ACCEPT }), made.token);
    expect(right.status).toBe(201);
  });

  it("a signed-out caller cannot accept, and a stranger holding the token cannot even tell who was invited", async () => {
    const { handlers } = build(app);
    const made = await invite("private-person@example.com");
    expect((await handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { body: ACCEPT }), made.token)).status).toBe(401);
    const view = JSON.stringify(await (await handlers.view(request(`/api/v1/invites/${made.token}`, { method: "GET" }), made.token)).json());
    expect(view).not.toContain("private-person@example.com");
  });
});

describe("concurrent accepts", () => {
  it("20 simultaneous accepts of one token by the invited person make exactly one deal", async () => {
    const made = await invite("eli-race@example.com");
    await addUser("88888888-8888-4888-8888-888888888820", "eli-race@example.com");
    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, i) => {
        const { handlers } = build(racers[i % racers.length]!);
        return handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user: "88888888-8888-4888-8888-888888888820", body: ACCEPT }), made.token);
      }),
    );
    expect(responses.map((r) => r.status).filter((s) => s >= 500)).toEqual([]);
    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
    expect(responses.every((r) => r.status === 201 || r.status === 200)).toBe(true);
    expect(await count("select count(*)::int n from deals d join creators c on c.id=d.creator_id where c.user_id=$1", ["88888888-8888-4888-8888-888888888820"])).toBe(1);
    expect(await count("select count(*)::int n from audit_log where entity_id=$1 and action ilike '%accept%'", [made.id])).toBeLessThanOrEqual(1);
  });

  it("the invited person and strangers racing on one token: one deal, and it is the invited person's", async () => {
    const made = await invite("dee-race@example.com");
    await addUser("88888888-8888-4888-8888-888888888830", "dee-race@example.com");
    const callers = ["88888888-8888-4888-8888-888888888830", USER_B, USER_C, USER_E, USER_B, USER_C];
    const responses = await Promise.all(
      callers.map((user, i) => build(racers[i % racers.length]!).handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user, body: ACCEPT }), made.token)),
    );
    const answers = await Promise.all(responses.map(async (r) => `${r.status} ${await r.clone().text()}`));
    expect(answers.filter((a) => a.startsWith("5")), answers.join(" | ")).toEqual([]);
    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
    const winner = (
      await rows(
        "select c.user_id from deal_invites i join deals d on d.id = i.accepted_deal_id join creators c on c.id = d.creator_id where i.id = $1",
        [made.id],
      )
    )[0]?.user_id;
    expect(winner).toBe("88888888-8888-4888-8888-888888888830");
  });

  it("two different invites racing for the last slot: one deal, the slot is never sold twice", async () => {
    const first = await invite("last-one@example.com", OFFER_ONE);
    await addUser("88888888-8888-4888-8888-888888888840", "last-one@example.com");
    // A second invite cannot exist while the slot is held, so make the second one before the first is accepted.
    const second = await invite("last-two@example.com", OFFER_ONE).catch(() => null);
    await addUser("88888888-8888-4888-8888-888888888841", "last-two@example.com");
    const attempts: Array<Promise<Response>> = [];
    attempts.push(build(racers[0]!).handlers.accept(request(`/api/v1/invites/${first.token}/accept`, { user: "88888888-8888-4888-8888-888888888840", body: ACCEPT }), first.token));
    if (second) {
      attempts.push(build(racers[1]!).handlers.accept(request(`/api/v1/invites/${second.token}/accept`, { user: "88888888-8888-4888-8888-888888888841", body: ACCEPT }), second.token));
    }
    const responses = await Promise.all(attempts);
    expect(responses.map((r) => r.status).filter((s) => s >= 500)).toEqual([]);
    const slots = (await rows("select slots_total, slots_filled from offers where id=$1", [OFFER_ONE]))[0]!;
    expect(Number(slots.slots_filled)).toBeLessThanOrEqual(Number(slots.slots_total));
    expect(await count("select count(*)::int n from deals where offer_id=$1", [OFFER_ONE])).toBe(Number(slots.slots_filled));
  });

  it("accepting while the founder revokes: the end state is either a deal and an accepted invite, or neither, never both", async () => {
    for (let round = 0; round < 8; round += 1) {
      const email = `revoke-race-${round}@example.com`;
      const user = `88888888-8888-4888-8888-8888888889${String(round).padStart(2, "0")}`;
      await addUser(user, email);
      const made = await invite(email);
      const [accepted, revoked] = await Promise.all([
        build(racers[0]!).handlers.accept(request(`/api/v1/invites/${made.token}/accept`, { user, body: ACCEPT }), made.token),
        build(racers[1]!).handlers.revoke(request(`/api/v1/offers/${made.offer}/invites/${made.id}/revoke`, { user: USER_A }), made.offer, made.id),
      ]);
      expect(accepted.status).toBeLessThan(500);
      expect(revoked.status).toBeLessThan(500);
      const status = (await rows("select status from deal_invites where id=$1", [made.id]))[0]!.status as string;
      const deals = await count("select count(*)::int n from deals d join creators c on c.id=d.creator_id where c.user_id=$1", [user]);
      expect(["accepted", "revoked"], `round ${round}: ${accepted.status}/${revoked.status}`).toContain(status);
      expect(deals, `round ${round}: invite ${status}`).toBe(status === "accepted" ? 1 : 0);
    }
  });
});

describe("cross-tenant", () => {
  it("another founder cannot list, resend, revoke or invite on this founder's offer, and gets the same answer as for an offer that does not exist", async () => {
    const { handlers } = build(app);
    const mine = await invite("tenant@example.com");
    const ghostOffer = "55555555-5555-4555-8555-5555555555ff";
    const ghostInvite = "66666666-6666-4666-8666-6666666666ff";
    const attempts = [
      ["list", (offer: string) => handlers.list(request(`/api/v1/offers/${offer}/invites`, { user: FOUNDER_B, method: "GET" }), offer)],
      ["create", (offer: string) => handlers.create(request(`/api/v1/offers/${offer}/invites`, { user: FOUNDER_B, body: { email: "intruder@example.com" } }), offer)],
    ] as const;
    for (const [name, run] of attempts) {
      expect(await shape(await run(mine.offer)), name).toEqual(await shape(await run(ghostOffer)));
    }
    const resend = (offer: string, inviteId: string) => handlers.resend(request(`/api/v1/offers/${offer}/invites/${inviteId}/resend`, { user: FOUNDER_B }), offer, inviteId);
    const revoke = (offer: string, inviteId: string) => handlers.revoke(request(`/api/v1/offers/${offer}/invites/${inviteId}/revoke`, { user: FOUNDER_B }), offer, inviteId);
    expect(await shape(await resend(mine.offer, mine.id))).toEqual(await shape(await resend(ghostOffer, ghostInvite)));
    expect(await shape(await revoke(mine.offer, mine.id))).toEqual(await shape(await revoke(ghostOffer, ghostInvite)));
    // The confused deputy: my own offer in the path, somebody else's invite id.
    const swapped = await shape(await revoke(OFFER_B, mine.id));
    expect(swapped.status).toBe(404);
    expect((await rows("select status, send_count from deal_invites where id=$1", [mine.id]))[0]).toMatchObject({ status: "pending" });
    expect(await count("select count(*)::int n from deal_invites where invitee_email_hash=$1", [hashInviteeEmail(SECRET, "intruder@example.com")])).toBe(0);
  });

  it("signed-out callers cannot use any founder route", async () => {
    const { handlers } = build(app);
    const mine = await invite("anon@example.com");
    expect((await handlers.list(request(`/api/v1/offers/${mine.offer}/invites`, { method: "GET" }), mine.offer)).status).toBe(401);
    expect((await handlers.create(request(`/api/v1/offers/${mine.offer}/invites`, { body: { email: "x@example.com" } }), mine.offer)).status).toBe(401);
    expect((await handlers.revoke(request(`/api/v1/offers/${mine.offer}/invites/${mine.id}/revoke`), mine.offer, mine.id)).status).toBe(401);
    expect((await rows("select status from deal_invites where id=$1", [mine.id]))[0]!.status).toBe("pending");
  });

  it("the owner's list shows status but never a token or a token hash", async () => {
    const { handlers } = build(app);
    const mine = await invite("listing@example.com");
    const hash = createHash("sha256").update(mine.token).digest("hex");
    const body = await (await handlers.list(request(`/api/v1/offers/${mine.offer}/invites`, { user: USER_A, method: "GET" }), mine.offer)).text();
    expect(body).toContain(mine.id);
    expect(body).not.toContain(mine.token);
    expect(body).not.toContain(hash);
    expect(body).not.toMatch(/token/i);
  });
});

describe("hashed at rest", () => {
  it("the stored value is the SHA-256 of the token, computed here independently", async () => {
    const made = await invite("hashcheck@example.com");
    const stored = (await rows("select token_hash from deal_invites where id=$1", [made.id]))[0]!.token_hash as string;
    expect(stored).toBe(createHash("sha256").update(made.token, "utf8").digest("hex"));
    expect(stored).not.toContain(made.token);
  });

  async function whereTokenSits(token: string): Promise<string[]> {
    const columns = await rows(
      `select table_name, column_name from information_schema.columns
       where table_schema='public' and data_type in ('text','character varying','character','json','jsonb') order by 1, 2`,
    );
    expect(columns.length).toBeGreaterThan(50);
    const hits: string[] = [];
    for (const { table_name, column_name } of columns as Array<{ table_name: string; column_name: string }>) {
      const found = await count(`select count(*)::int n from "${table_name}" where "${column_name}"::text like '%' || $1 || '%'`, [token]);
      if (found > 0) hits.push(`${table_name}.${column_name} (${found} row${found === 1 ? "" : "s"})`);
    }
    return hits;
  }

  it("scanning every text, varchar, json and jsonb column: the raw token is in no table at all (ruling 7 Dec)", async () => {
    const made = await invite("scan@example.com");
    expect((await whereTokenSits(made.token)).join(", "), "raw token found at rest").toBe("");
  });

  // Founder ruling 7 Dec 2026: the outbox carries the token sealed with AES-256-GCM under a key derived from
  // INVITE_HASH_SECRET; the sender opens it, sends, then blanks the payload; expiry and revoke blank it too.
  // The unseal below is written here with node:crypto, from the ruling, not by calling the code under test.
  const unseal = (secret: string, sealed: string): string | null => {
    const [version, iv, tag, body] = sealed.split(".");
    if (version !== "v1" || !iv || !tag || !body) return null;
    try {
      const key = Buffer.from(hkdfSync("sha256", secret, "", "invite-outbox-token-v1", 32));
      const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
      decipher.setAuthTag(Buffer.from(tag, "base64url"));
      return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
    } catch {
      return null;
    }
  };
  const outboxPayload = async (inviteId: string): Promise<Record<string, unknown>> =>
    (await rows("select payload from notifications_outbox where idempotency_key like $1", [`invite:${inviteId}:send:%`]))[0]!.payload as Record<string, unknown>;

  describe("the token in the outbox is sealed", () => {
    it("the payload holds a sealed token that opens, independently, to exactly the invite token", async () => {
      const made = await invite("sealed@example.com");
      const payload = await outboxPayload(made.id);
      expect(JSON.stringify(payload)).not.toContain(made.token);
      const sealed = String(payload.token_sealed);
      const [, iv, tag] = sealed.split(".");
      expect(Buffer.from(iv!, "base64url")).toHaveLength(12);
      expect(Buffer.from(tag!, "base64url")).toHaveLength(16);
      expect(unseal(SECRET, sealed)).toBe(made.token);
    });

    it("the wrong secret, a flipped byte or a swapped tag does not open it", async () => {
      const made = await invite("sealed-bad@example.com");
      const sealed = String((await outboxPayload(made.id)).token_sealed);
      expect(unseal(LIMIT_SECRET, sealed)).toBeNull();
      const [v, iv, tag, body] = sealed.split(".") as [string, string, string, string];
      const flipped = Buffer.from(body, "base64url");
      flipped[0] = flipped[0]! ^ 1;
      expect(unseal(SECRET, [v, iv, tag, flipped.toString("base64url")].join("."))).toBeNull();
      const otherTag = Buffer.from(tag, "base64url");
      otherTag[0] = otherTag[0]! ^ 1;
      expect(unseal(SECRET, [v, iv, otherTag.toString("base64url"), body].join("."))).toBeNull();
    });

    it("two sealings of one token differ (a fresh nonce each time), and a resend seals again without storing the token", async () => {
      const first = await invite("sealed-resend@example.com");
      const before = String((await outboxPayload(first.id)).token_sealed);
      const { handlers } = build(app);
      clock = new Date(clock.getTime() + (INVITE_RESEND_COOLDOWN_MINUTES + 1) * 60_000);
      const response = await handlers.resend(request(`/api/v1/offers/${first.offer}/invites/${first.id}/resend`, { user: USER_A }), first.offer, first.id);
      expect(response.status).toBe(200);
      const all = await rows("select payload from notifications_outbox where idempotency_key like $1", [`invite:${first.id}:send:%`]);
      expect(all.length).toBeGreaterThanOrEqual(2);
      const sealedValues = all.map((r) => String((r.payload as Record<string, unknown>).token_sealed));
      expect(new Set(sealedValues).size).toBe(sealedValues.length);
      expect(sealedValues).toContain(before);
      expect(JSON.stringify(all)).not.toContain(first.token);
    });

    it("after the sender blanks it the payload is empty and holds no token", async () => {
      const made = await invite("sent@example.com");
      await createDrizzleInviteRepository(app.db).blankOutboxPayload(`invite:${made.id}:send:1`);
      expect(await outboxPayload(made.id)).toEqual({});
      expect((await whereTokenSits(made.token)).join(", ")).toBe("");
    });

    it("revoking an invite blanks its unsent payload", async () => {
      const made = await invite("revoked-unsent@example.com");
      const { handlers } = build(app);
      expect((await handlers.revoke(request(`/api/v1/offers/${made.offer}/invites/${made.id}/revoke`, { user: USER_A }), made.offer, made.id)).status).toBe(200);
      expect(await outboxPayload(made.id)).toEqual({});
    });

    it("expiry blanks the unsent payload; an unexpired invite's payload is left alone", async () => {
      const dead = await invite("expired-unsent@example.com");
      const live = await invite("still-open@example.com");
      await rows("update deal_invites set expires_at = $2 where id = $1", [dead.id, new Date(clock.getTime() - 1000).toISOString()]);
      const moved = await createDrizzleInviteRepository(app.db).expirePending({ now: clock, limit: 100, requestId: "qa-expire" });
      expect(moved).toContain(dead.id);
      expect(moved).not.toContain(live.id);
      expect(await outboxPayload(dead.id)).toEqual({});
      expect(unseal(SECRET, String((await outboxPayload(live.id)).token_sealed))).toBe(live.token);
    });
  });
});
