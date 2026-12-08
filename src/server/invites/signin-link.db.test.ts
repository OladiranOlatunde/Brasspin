import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { INVITE_SIGNIN_LINK_PER_IP_PER_HOUR, INVITE_SIGNIN_LINK_PER_TOKEN_PER_HOUR } from "@/config/constants";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { offers, startups, users } from "@/db/schema";
import { createBodySeal } from "@/server/idempotency/body-seal";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";
import { createInviteHandlers } from "@/server/invites/handlers";
import { createDrizzleInviteRepository } from "@/server/invites/repository.drizzle";
import { createInviteService } from "@/server/invites/service";
import { hashInviteeEmail, hashInviteToken, newInviteToken } from "@/server/invites/token";
import { makeOfferRow, makeStartup, USER_A, USER_B } from "@/server/offers/fake-repository.test-utils";
import { consumeLimit } from "@/server/rate-limit/limiter";
import { createRateLimitStore } from "@/server/rate-limit/repository.drizzle";

// Real Postgres (invites and the rate limiter), fake email transport: POST /api/v1/invites/{token}/signin-link (ruling 14).

const ORIGIN = "https://app.example.com";
const OFFER = "55555555-5555-4555-8555-555555555555";
const SECRET = "z".repeat(40);
const LIMIT_SECRET = "l".repeat(40);
const clock = new Date("2026-12-08T12:00:00.000Z");

type Sent = { email: string; invitePath: string };

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let ids = 0;
let lastToken = "";
let sent: Sent[] = [];
let sendFails = false;
let pending: Promise<void>[] = [];
let logs: string[] = [];
let ipCounter = 0;
let offerCounter = 0;

const handlers = () =>
  createInviteHandlers({
    service: createInviteService({
      repo: createDrizzleInviteRepository(app.db),
      now: () => clock,
      newId: () => `88888888-8888-4888-8888-${String(++ids).padStart(12, "0")}`,
      newToken: () => {
        lastToken = newInviteToken();
        return lastToken;
      },
      hashSecret: SECRET,
      randomSuffix: () => "abcd",
    }),
    getUserId: async () => null,
    appOrigin: ORIGIN,
    sealResponse: createBodySeal(SECRET),
    idempotency: createIdempotencyRunner({ store: createIdempotencyStore(app.db), now: () => clock, onHousekeepingError: (error) => { throw error; } }),
    limit: (request) =>
      consumeLimit({ store: createRateLimitStore(app.db), secret: LIMIT_SECRET, now: () => clock, retentionMs: 48 * 3_600_000, onPurgeError: (error) => { throw error; } }, request),
    hashAddress: (email) => hashInviteeEmail(SECRET, email),
    sendSignInLink: async (input) => {
      if (sendFails) throw Object.assign(new Error(`could not send to ${input.email} via ${input.invitePath}`), { name: "SendError", code: "boom" });
      sent.push(input);
    },
    defer: (work) => {
      pending.push(work());
    },
  });

// Each call comes from its own client address unless one is given, so the per-address counter does not couple tests.
async function call(token: string, init: { headers?: Record<string, string>; body?: BodyInit; query?: string; ip?: string } = {}) {
  const request = new Request(`${ORIGIN}/api/v1/invites/${token}/signin-link${init.query ?? ""}`, {
    method: "POST",
    headers: { origin: ORIGIN, "x-forwarded-for": init.ip ?? `203.0.113.${(ipCounter += 1)}`, ...init.headers },
    body: init.body,
  });
  const response = await handlers().signinLink(request, token);
  await Promise.all(pending);
  pending = [];
  return { status: response.status, body: await response.text(), headers: Object.fromEntries([...response.headers.entries()].sort()) };
}

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  for (const [id, email] of [
    [USER_A, "founder@example.com"],
    [USER_B, "other@example.com"],
  ] as const) {
    await owner.db.insert(users).values({ id, email });
  }
  await owner.db.insert(startups).values(makeStartup());
  await owner.db.insert(offers).values(makeOfferRow({ id: OFFER, slug: "videos-abcd", status: "live", slotsTotal: 5 }));
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    logs.push(args.map(String).join(" "));
  });
  vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
    logs.push(args.map(String).join(" "));
  });
});

afterAll(async () => {
  vi.restoreAllMocks();
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("the same answer for every token", () => {
  it("answers valid, unknown, malformed, expired, revoked, declined and accepted-looking tokens with identical status, body and headers", async () => {
    sent = [];
    const valid = await invite("valid@example.com");
    const expired = await invite("expired@example.com");
    await owner.client.query("update deal_invites set expires_at = $2 where id = $1", [expired.id, new Date(clock.getTime() - 1000)]);
    const revoked = await invite("revoked@example.com");
    await owner.client.query("update deal_invites set status='revoked' where id = $1", [revoked.id]);
    const declined = await invite("declined@example.com");
    await owner.client.query("update deal_invites set status='declined', invitee_email = null where id = $1", [declined.id]);
    const accepted = await invite("accepted@example.com");
    await owner.client.query("update deal_invites set status='accepted' where id = $1", [accepted.id]);
    const suppressed = await invite("suppressed@example.com");
    await owner.client.query("insert into invite_suppressions (email_hash) values ($1)", [hashInviteeEmail(SECRET, "suppressed@example.com")]);

    const results = {
      valid: await call(valid.token),
      unknown: await call(newInviteToken()),
      malformed: await call("not-a-token"),
      expired: await call(expired.token),
      revoked: await call(revoked.token),
      declined: await call(declined.token),
      accepted: await call(accepted.token),
      suppressed: await call(suppressed.token),
    };
    const reference = results.valid;
    expect(reference.status).toBe(202);
    for (const [name, result] of Object.entries(results)) expect({ name, ...result }).toEqual({ name, ...reference });
    // Only the open invite sent anything, and only to its locked address.
    expect(sent).toEqual([{ email: "valid@example.com", invitePath: `/invite/${valid.token}` }]);
  });

  it("sends no-store and no-referrer on every outcome", async () => {
    const open = await invite("headers@example.com");
    for (const token of [open.token, newInviteToken(), "x"]) {
      const result = await call(token);
      expect(result.headers["cache-control"]).toBe("no-store");
      expect(result.headers["referrer-policy"]).toBe("no-referrer");
    }
  });

  it("never puts the token, the address or the hash in the response body or headers", async () => {
    const open = await invite("body@example.com");
    const result = await call(open.token);
    const everything = JSON.stringify(result);
    expect(everything).not.toContain(open.token);
    expect(everything).not.toContain(hashInviteToken(open.token));
    expect(everything).not.toContain("body@example.com");
  });
});

describe("nobody but the locked address gets mail", () => {
  it("ignores an address in the body, the query string and the headers", async () => {
    sent = [];
    const open = await invite("locked@example.com");
    const attacker = "attacker@example.net";
    await call(open.token, {
      query: `?email=${attacker}&to=${attacker}&callbackUrl=https://evil.example/x`,
      body: JSON.stringify({ email: attacker, to: attacker, callbackUrl: "https://evil.example/x" }),
      headers: {
        "content-type": "application/json",
        "x-email": attacker,
        "x-forwarded-host": "evil.example",
        host: "evil.example",
        referer: "https://evil.example/",
        cc: attacker,
        bcc: attacker,
        to: `${attacker}%0d%0aBcc: ${attacker}`,
      },
    });
    expect(sent).toEqual([{ email: "locked@example.com", invitePath: `/invite/${open.token}` }]);
    expect(JSON.stringify(sent)).not.toContain("attacker");
  });

  it("builds the invite path from the token alone: it is never the request's own callback", async () => {
    sent = [];
    const open = await invite("callback@example.com");
    await call(open.token, { query: "?callbackUrl=//evil.example&redirectTo=https://evil.example", body: "callbackUrl=https://evil.example", headers: { "content-type": "application/x-www-form-urlencoded" } });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.invitePath).toBe(`/invite/${open.token}`);
    expect(sent[0]?.invitePath).toMatch(/^\/invite\/[A-Za-z0-9_-]{43}$/);
  });

  it("sends nothing for unknown, expired and revoked tokens", async () => {
    sent = [];
    const expired = await invite("nothing-expired@example.com");
    await owner.client.query("update deal_invites set expires_at = $2 where id = $1", [expired.id, new Date(clock.getTime())]);
    const revoked = await invite("nothing-revoked@example.com");
    await owner.client.query("update deal_invites set status='revoked' where id = $1", [revoked.id]);
    for (const token of [newInviteToken(), expired.token, revoked.token]) await call(token);
    expect(sent).toEqual([]);
  });

  it("refuses a request that did not come from the app, and sends nothing", async () => {
    sent = [];
    const open = await invite("origin@example.com");
    const response = await handlers().signinLink(new Request(`${ORIGIN}/api/v1/invites/${open.token}/signin-link`, { method: "POST", headers: { origin: "https://evil.example" } }), open.token);
    expect(response.status).toBe(403);
    expect(sent).toEqual([]);
  });
});

describe("rate limits", () => {
  it("stays 202 and sends no more than the per-token limit", async () => {
    sent = [];
    const open = await invite("token-limit@example.com");
    const answers = [];
    for (let i = 0; i < INVITE_SIGNIN_LINK_PER_TOKEN_PER_HOUR + 3; i += 1) answers.push(await call(open.token));
    expect(sent).toHaveLength(INVITE_SIGNIN_LINK_PER_TOKEN_PER_HOUR);
    for (const answer of answers) expect(answer).toEqual(answers[0]);
    expect(answers[0]?.status).toBe(202);
    expect(answers[0]?.headers["retry-after"]).toBeUndefined();
  });

  it("stays 202 and sends no more than the per-address limit across different tokens", async () => {
    sent = [];
    const ip = "198.51.100.77";
    const answers = [];
    const total = INVITE_SIGNIN_LINK_PER_IP_PER_HOUR + 2;
    // One open invite per request, so only the address limit can stop the later ones.
    for (let i = 0; i < total; i += 1) {
      const open = await invite(`ip-${i}@example.com`);
      answers.push(await call(open.token, { ip }));
    }
    expect(sent).toHaveLength(INVITE_SIGNIN_LINK_PER_IP_PER_HOUR);
    for (const answer of answers) expect(answer).toEqual(answers[0]);
  });
});

describe("failure and logs", () => {
  it("answers the same 202 when the email cannot be sent, and logs neither token, address nor path", async () => {
    const open = await invite("fails@example.com");
    const reference = await call(open.token);
    const other = await invite("fails2@example.com");
    sendFails = true;
    logs = [];
    const failed = await call(other.token);
    sendFails = false;
    expect(failed).toEqual(reference);
    expect(logs.some((line) => line.includes("invite.signin_link_failed"))).toBe(true);
    const all = logs.join("\n");
    expect(all).not.toContain(other.token);
    expect(all).not.toContain(hashInviteToken(other.token));
    expect(all).not.toContain("fails2@example.com");
    expect(all).not.toContain("/invite/");
  });

  it("logs nothing that contains the token on the normal path", async () => {
    logs = [];
    const open = await invite("quiet@example.com");
    await call(open.token);
    await call(newInviteToken());
    expect(logs.join("\n")).not.toContain(open.token);
  });
});

// Creates an invite on a fresh offer so the per-offer pending cap never limits the loop.
async function invite(email: string): Promise<{ id: string; token: string }> {
  offerCounter += 1;
  const offerId = `99999999-9999-4999-8999-${String(offerCounter).padStart(12, "0")}`;
  await owner.db.insert(offers).values(makeOfferRow({ id: offerId, slug: `extra-${offerCounter}-abcd`, status: "live", slotsTotal: 5 }));
  const service = createInviteService({
    repo: createDrizzleInviteRepository(app.db),
    now: () => clock,
    newId: () => `88888888-8888-4888-8888-${String(++ids).padStart(12, "0")}`,
    newToken: () => {
      lastToken = newInviteToken();
      return lastToken;
    },
    hashSecret: SECRET,
    randomSuffix: () => "abcd",
  });
  const result = await service.createInvite(USER_A, offerId, { email, note: null, promo_code: null }, "req");
  if (!result.ok) throw new Error(result.message);
  return { id: result.value.invite_id, token: lastToken };
}
