import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildAuthConfig, isAccountAllowedToSignIn } from "@/auth/config";
import { EnvError, readAuthEnv } from "@/config/env";
import nextConfig from "../../next.config";
import { createOfferSchema } from "@/server/domain/offer-input";
import { createOfferHandlers } from "@/server/offers/handlers";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createOfferService } from "@/server/offers/service";
import {
  FakeOfferRepository,
  STARTUP_A,
  STARTUP_B,
  USER_A,
  USER_B,
  makeOfferRow,
  makeStartup,
} from "@/server/offers/fake-repository.test-utils";
import { validCreateBody } from "@/server/offers/fixtures.test-utils";

/**
 * Independent security review of the merged auth (PR #29) and offers API (PR #31).
 * Written from AGENTS.md section 6 and PRD 10.6, 10.10 and D-17/IR-21, not from the implementers' tests.
 *
 * Convention: a test that passes asserts a control that works. `it.fails` pins a confirmed defect: it is green while
 * the defect exists and goes red when it is fixed, which is the signal to turn it into a plain `it`. Each pin carries
 * its finding ID (see the PR description).
 */

const ORIGIN = "https://app.test";
const DRAFT_ID = "33333333-3333-4333-8333-333333333333";
const LIVE_ID = "44444444-4444-4444-8444-444444444444";

function harness() {
  let counter = 0;
  const repo = new FakeOfferRepository();
  repo.addStartup(makeStartup());
  repo.addStartup(makeStartup({ id: STARTUP_B, ownerUserId: USER_B, slug: "beta", name: "Beta" }));
  repo.addOffer(makeOfferRow({ id: DRAFT_ID, slug: "a-draft-abcd", status: "draft" }));
  repo.addOffer(makeOfferRow({ id: LIVE_ID, slug: "a-live-abcd", status: "live", commercialSource: "stripe", fitAnswers: { secret: "private" } }));
  const service = createOfferService({
    repo,
    now: () => new Date("2026-12-03T10:00:00.000Z"),
    newId: () => crypto.randomUUID(),
    randomSuffix: () => String((counter += 1)).padStart(4, "0"),
  });
  const handlers = createOfferHandlers({
    service,
    appOrigin: ORIGIN,
    getUserId: async (request) => request.headers.get("x-test-user"),
    idempotency: createIdempotencyRunner({
      store: new FakeIdempotencyStore(),
      now: () => new Date("2026-12-03T10:00:00.000Z"),
      onHousekeepingError: () => {},
    }),
  });
  return { repo, handlers };
}

type Init = { user?: string | null; origin?: string | null; type?: string | null; body?: unknown; headers?: Record<string, string> };

let keyCounter = 0;

function post(path: string, init: Init = {}): Request {
  // Publish requires an Idempotency-Key (OQ-56); a fresh one per request keeps each call independent.
  const headers: Record<string, string> = { "idempotency-key": `sec-key-${(keyCounter += 1)}`, ...init.headers };
  if (init.user) headers["x-test-user"] = init.user;
  const origin = init.origin === undefined ? ORIGIN : init.origin;
  if (origin !== null) headers.origin = origin;
  const type = init.type === undefined ? "application/json" : init.type;
  if (type !== null) headers["content-type"] = type;
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers,
    body: init.body === undefined ? undefined : typeof init.body === "string" ? init.body : JSON.stringify(init.body),
  });
}

function get(path: string, user?: string): Request {
  return new Request(`${ORIGIN}${path}`, { headers: user ? { "x-test-user": user } : {} });
}

const bodyOf = async (response: Response) => (await response.json()) as Record<string, unknown>;
const errorOf = async (response: Response) => ((await bodyOf(response)).error ?? {}) as { code?: string; details?: unknown };

// ---------------------------------------------------------------------------------------------------------------
// Authorization and tenant isolation (PRD 10.10, AGENTS 6 and 7). In-memory repository: this proves the service and
// policy layer. It does NOT prove Postgres RLS, which does not exist yet for offers (see PR, unverified).
// ---------------------------------------------------------------------------------------------------------------

describe("offers: anonymous access", () => {
  it("creating an offer needs a session", async () => {
    const { handlers } = harness();
    const response = await handlers.create(post("/api/v1/offers", { body: validCreateBody() }));
    expect(response.status).toBe(401);
  });

  it("publishing needs a session", async () => {
    const { handlers, repo } = harness();
    const response = await handlers.publish(post(`/api/v1/offers/${DRAFT_ID}/publish`), DRAFT_ID);
    expect(response.status).toBe(401);
    expect(repo.offers.get(DRAFT_ID)?.status).toBe("draft");
  });

  it("a live offer is public and a draft is invisible, with the same 404 as a missing offer", async () => {
    const { handlers } = harness();
    expect((await handlers.read(get("/x"), "a-live-abcd")).status).toBe(200);
    const draft = await handlers.read(get("/x"), "a-draft-abcd");
    const missing = await handlers.read(get("/x"), "no-such-offer");
    expect(draft.status).toBe(404);
    expect(missing.status).toBe(404);
    const strip = ({ error }: Record<string, unknown>) => ({ ...(error as Record<string, unknown>), request_id: undefined });
    expect(strip(await bodyOf(draft))).toEqual(strip(await bodyOf(missing)));
  });

  it.each(["pending_payment", "paused", "filled", "expired", "closed"])(
    "an offer that is %s is hidden from visitors and other users, and visible to its owner (default deny, OQ-08)",
    async (status) => {
      const { handlers, repo } = harness();
      repo.addOffer(makeOfferRow({ id: "55555555-5555-4555-8555-555555555555", slug: "hidden-abcd", status }));
      expect((await handlers.read(get("/x"), "hidden-abcd")).status).toBe(404);
      expect((await handlers.read(get("/x", USER_B), "hidden-abcd")).status).toBe(404);
      expect((await handlers.read(get("/x", USER_A), "hidden-abcd")).status).toBe(200);
    },
  );

  it("the public list contains live offers only", async () => {
    const { handlers } = harness();
    const page = await bodyOf(await handlers.list(get("/api/v1/offers")));
    const slugs = (page.items as Array<{ slug: string }>).map((item) => item.slug);
    expect(slugs).toEqual(["a-live-abcd"]);
  });
});

describe("offers: user B against user A's data", () => {
  it("cannot read A's draft: 404, not 403, so the id is not confirmed to exist", async () => {
    const { handlers } = harness();
    expect((await handlers.read(get("/x", USER_B), "a-draft-abcd")).status).toBe(404);
  });

  it("cannot publish A's draft: 404, and the draft stays a draft", async () => {
    const { handlers, repo } = harness();
    const response = await handlers.publish(post(`/api/v1/offers/${DRAFT_ID}/publish`, { user: USER_B }), DRAFT_ID);
    expect(response.status).toBe(404);
    expect(repo.offers.get(DRAFT_ID)?.status).toBe("draft");
    expect(repo.audit).toEqual([]);
    expect(repo.startups.get(STARTUP_B)?.foundingPartnerNumber).toBeNull();
  });

  it("cannot publish A's live offer: 403", async () => {
    const { handlers } = harness();
    expect((await handlers.publish(post(`/api/v1/offers/${LIVE_ID}/publish`, { user: USER_B }), LIVE_ID)).status).toBe(403);
  });

  it("sees no owner-only field on A's live offer, and the owner does", async () => {
    const { handlers } = harness();
    const asB = await bodyOf(await handlers.read(get("/x", USER_B), "a-live-abcd"));
    const asVisitor = await bodyOf(await handlers.read(get("/x"), "a-live-abcd"));
    const asOwner = await bodyOf(await handlers.read(get("/x", USER_A), "a-live-abcd"));
    for (const view of [asB, asVisitor]) {
      for (const key of ["commercial_source", "fit_answers", "publish_authority_ack_at", "is_founding_listing", "extension_used"]) {
        expect(view, key).not.toHaveProperty(key);
      }
    }
    expect(asOwner).toHaveProperty("commercial_source", "stripe");
  });

  it("a public offer body exposes no user id, owner id, or storage key", async () => {
    const { handlers } = harness();
    const text = JSON.stringify(await bodyOf(await handlers.read(get("/x"), "a-live-abcd")));
    for (const secret of [USER_A, "owner", "logo_key", "logoKey", "owner_user_id"]) expect(text).not.toContain(secret);
  });

  it("the owner-only read response is not cacheable by a shared cache", async () => {
    const { handlers } = harness();
    const response = await handlers.read(get("/x", USER_A), "a-live-abcd");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("vary")?.toLowerCase()).toContain("cookie");
  });
});

describe("offers: publishing is a guarded transition", () => {
  it("publishes once, writes one audit row, and a second publish is a 409 that lists the valid actions", async () => {
    const { handlers, repo } = harness();
    const first = await handlers.publish(post(`/api/v1/offers/${DRAFT_ID}/publish`, { user: USER_A }), DRAFT_ID);
    expect(first.status).toBe(200);
    expect(repo.offers.get(DRAFT_ID)?.status).toBe("live");
    expect(repo.audit.filter((entry) => entry.action === "offer.transition")).toHaveLength(1);

    const second = await handlers.publish(post(`/api/v1/offers/${DRAFT_ID}/publish`, { user: USER_A }), DRAFT_ID);
    expect(second.status).toBe(409);
    expect(((await errorOf(second)).details as { allowed?: unknown }).allowed).toBeInstanceOf(Array);
    expect(repo.audit.filter((entry) => entry.action === "offer.transition")).toHaveLength(1);
  });

  it.each(["not-a-uuid", "../../etc/passwd", "33333333-3333-4333-8333-33333333333g"])("an id that is not a UUID (%s) is a 404, never a query", async (id) => {
    const { handlers } = harness();
    expect((await handlers.publish(post(`/api/v1/offers/${encodeURIComponent(id)}/publish`, { user: USER_A }), id)).status).toBe(404);
  });

  it.each(["UPPER", "has space", "a/b", "-leading", "x".repeat(121), "a%00b", "a'; drop table offers;--"])("a slug of %j is a 404", async (slug) => {
    const { handlers } = harness();
    expect((await handlers.read(get("/x", USER_A), slug)).status).toBe(404);
  });

  // IR-21 / D-17 / AGENTS 5: "A commercial ladder cannot be published without a verified source."
  // F-01: commercial_source is a value the founder types ("stripe" or "server"). Nothing checks that a Stripe connection
  // or a server-event key exists. The only verification at publish is the pixel, and only for a *conversions* bonus.
  it("F-01 a revenue ladder with a claimed but unverified commercial_source is refused at publish", async () => {
    const { handlers, repo } = harness();
    repo.addOffer(
      makeOfferRow({
        id: "66666666-6666-4666-8666-666666666666",
        slug: "revenue-abcd",
        commercialSource: "stripe",
        terms: {
          currency: "USD",
          deliverablesTotal: 5,
          baseCents: 50000,
          totalCapCents: 100000,
          bonus: { capCents: 50000, revenue: { tiers: [{ threshold: 100000, amountCents: 20000 }] } },
        },
      }),
    );
    const response = await handlers.publish(post("/api/v1/offers/66666666-6666-4666-8666-666666666666/publish", { user: USER_A }), "66666666-6666-4666-8666-666666666666");
    expect(response.status).not.toBe(200);
    expect(repo.offers.get("66666666-6666-4666-8666-666666666666")?.status).toBe("draft");
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Request validation
// ---------------------------------------------------------------------------------------------------------------

describe("offers: request validation", () => {
  it.each(["status", "slug", "startup_id", "slots_filled", "is_founding_listing", "listing_ends_at", "founding_partner_number", "owner_user_id"])(
    "mass assignment: a body that sets %s is refused as an unknown field",
    async (field) => {
      const { handlers, repo } = harness();
      const before = repo.offers.size;
      const response = await handlers.create(post("/api/v1/offers", { user: USER_A, body: { ...validCreateBody(), [field]: field === "status" ? "live" : "x" } }));
      expect(response.status).toBe(422);
      expect(repo.offers.size).toBe(before);
    },
  );

  it("a valid body by an owner creates a draft, never a live offer, whatever the client says", async () => {
    const { handlers, repo } = harness();
    const response = await handlers.create(post("/api/v1/offers", { user: USER_A, body: validCreateBody() }));
    expect(response.status).toBe(201);
    const created = await bodyOf(response);
    expect(created.status).toBe("draft");
    expect(repo.offers.get(String(created.id))?.startupId).toBe(STARTUP_A);
  });

  it("a user with no startup cannot create an offer", async () => {
    const { handlers } = harness();
    const response = await handlers.create(post("/api/v1/offers", { user: "99999999-9999-4999-8999-999999999999", body: validCreateBody() }));
    expect(response.status).toBe(409);
  });

  it("ugc_production with any performance ladder is refused (D-34)", async () => {
    const { handlers } = harness();
    const response = await handlers.create(post("/api/v1/offers", { user: USER_A, body: { ...validCreateBody(), deliverable_type: "ugc_production" } }));
    expect(response.status).toBe(422);
  });

  it("a customer or revenue ladder without any commercial_source is refused at create (D-17)", async () => {
    const { handlers } = harness();
    const body = validCreateBody() as { terms: { bonus: Record<string, unknown> } };
    body.terms.bonus = { capCents: 50000, revenue: { tiers: [{ threshold: 100000, amountCents: 20000 }] } };
    expect((await handlers.create(post("/api/v1/offers", { user: USER_A, body }))).status).toBe(422);
  });

  it.each([
    ["text/plain", "{}"],
    ["application/x-www-form-urlencoded", "a=b"],
    [null, "{}"],
  ])("a content type of %s is refused", async (type, body) => {
    const { handlers } = harness();
    expect((await handlers.create(post("/api/v1/offers", { user: USER_A, type, body }))).status).toBe(422);
  });

  it("a body declared larger than 256 KiB is refused", async () => {
    const { handlers } = harness();
    const response = await handlers.create(post("/api/v1/offers", { user: USER_A, headers: { "content-length": String(300 * 1024) }, body: "{}" }));
    expect(response.status).toBe(422);
  });

  it("malformed JSON is a 422, not a 500", async () => {
    const { handlers } = harness();
    expect((await handlers.create(post("/api/v1/offers", { user: USER_A, body: "{not json" }))).status).toBe(422);
  });

  it.each([
    ["limit", "0"],
    ["limit", "1000000"],
    ["limit", "abc"],
    ["cursor", "x".repeat(600)],
    ["cursor", "not-a-cursor"],
    ["beginner", "yes"],
    ["unknown", "1"],
  ])("a list query with %s=%s is a 422", async (key, value) => {
    const { handlers } = harness();
    expect((await handlers.list(get(`/api/v1/offers?${key}=${encodeURIComponent(value)}`))).status).toBe(422);
  });

  it("filter values reach the query as parameters: an injection string returns no rows, not an error", async () => {
    const { handlers } = harness();
    const response = await handlers.list(get(`/api/v1/offers?format=${encodeURIComponent("x'); drop table offers;--")}`));
    expect(response.status).toBe(200);
    expect((await bodyOf(response)).items).toEqual([]);
  });
});

describe("offers: CSRF and origin on state-changing requests (PRD 10.6.1)", () => {
  const cases: Array<[string, string | null]> = [
    ["a missing Origin", null],
    ["a different origin", "https://evil.example"],
    ["the null origin of a sandboxed frame", "null"],
    ["the same host on http", "http://app.test"],
    ["a look-alike suffix", "https://app.test.evil.example"],
    ["a trailing slash", "https://app.test/"],
  ];

  it.each(cases)("create refuses %s, even for a signed-in user", async (_label, origin) => {
    const { handlers, repo } = harness();
    const before = repo.offers.size;
    const response = await handlers.create(post("/api/v1/offers", { user: USER_A, origin, body: validCreateBody() }));
    expect(response.status).toBe(403);
    expect(repo.offers.size).toBe(before);
  });

  it.each(cases)("publish refuses %s, even for the owner", async (_label, origin) => {
    const { handlers, repo } = harness();
    const response = await handlers.publish(post(`/api/v1/offers/${DRAFT_ID}/publish`, { user: USER_A, origin }), DRAFT_ID);
    expect(response.status).toBe(403);
    expect(repo.offers.get(DRAFT_ID)?.status).toBe("draft");
  });

  it("an anonymous request from a hostile origin is refused as a CSRF attempt before anything about auth is revealed", async () => {
    const { handlers } = harness();
    expect((await handlers.create(post("/api/v1/offers", { origin: "https://evil.example", body: validCreateBody() }))).status).toBe(403);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// URLs: stored destination of the link page, so it must be a safe https URL (AGENTS 6)
// ---------------------------------------------------------------------------------------------------------------

describe("offers: product_url and reference_url", () => {
  const parse = (product_url: string) => createOfferSchema.safeParse({ ...validCreateBody(), product_url });

  it.each([
    "http://example.com",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "https://user:pass@example.com",
    "https://user@example.com",
    "//example.com",
    "example.com",
    "https://localhost",
    "https://intranet",
    "https://[::1]/",
    `https://example.com/${"a".repeat(2100)}`,
    "ftp://example.com",
  ])("rejects %j", (value) => {
    expect(parse(value).success).toBe(false);
  });

  it("accepts a normal https URL", () => {
    expect(parse("https://example.com/path?ref=1").success).toBe(true);
  });

  // F-06: the schema validates the parsed form (`new URL(value)`) but the handler stores the raw string. The WHATWG
  // parser strips leading and trailing control characters and spaces, turns backslashes into slashes and collapses
  // `https:///host`, so each value below passes validation while the stored text is not the URL that was checked. The
  // link page redirects to the stored text. A NUL also cannot be stored in PostgreSQL text or jsonb, so it would reach
  // the database and fail there as a 500 (not verified against a database in this PR).
  for (const value of ["https:///example.com", "\u0000https://example.com", " https://example.com", "https://example.com\n", "https:\\\\example.com"]) {
    it(`F-06 rejects ${JSON.stringify(value)} instead of storing it raw`, () => {
      expect(parse(value).success).toBe(false);
    });
  }

  // F-04: the check is "https, no credentials, hostname contains a dot". An IP literal or a dotted internal name
  // passes. Nothing fetches this URL yet, so this is not exploitable today; it becomes SSRF the first time the server
  // fetches it (pixel verification, link check). AGENTS 6 requires an SSRF design before any such fetch.
  for (const value of ["https://169.254.169.254/latest/meta-data", "https://127.0.0.1/", "https://10.0.0.5/", "https://localhost./", "https://2130706433/", "https://0x7f.0.0.1/"]) {
    it(`F-04 rejects ${value}`, () => {
      expect(parse(value).success).toBe(false);
    });
  }

  // Numeric and bracketed address forms are rejected by the validator on main (#58). The wildcard-DNS names below
  // still resolve to loopback and the validator does not resolve hosts, so they remain expected failures until an
  // SSRF-safe address policy exists; no user-supplied URL is fetched by the current app (ADR-005).
  for (const [label, value] of [
    ["decimal IPv4", "https://2130706433/"],
    ["octal IPv4", "https://0177.0.0.1/"],
    ["hex IPv4", "https://0x7f.0.0.1/"],
    ["IPv6 loopback", "https://[::1]/"],
    ["IPv4-mapped IPv6 loopback", "https://[::ffff:127.0.0.1]/"],
    ["trailing-dot loopback", "https://127.0.0.1./"],
  ] as const) {
    it(`F-04 rejects ${label}`, () => {
      expect(parse(value).success).toBe(false);
    });
  }
  for (const [label, value] of [
    ["nip.io loopback", "https://127.0.0.1.nip.io/"],
    ["sslip.io loopback", "https://127.0.0.1.sslip.io/"],
    ["localtest.me loopback", "https://localtest.me/"],
  ] as const) {
    it.fails(`F-04 rejects ${label}`, () => {
      expect(parse(value).success).toBe(false);
    });
  }

  it("does not permit userinfo even when the hostname is public", () => {
    expect(parse("https://user:pass@example.com/").success).toBe(false);
  });

  it.each(["https://bücher.example/", "https://xn--bcher-kva.example/"])("accepts syntactically valid IDN host %s", (value) => {
    expect(parse(value).success).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Auth configuration (PR #29)
// ---------------------------------------------------------------------------------------------------------------

const ENV = {
  AUTH_ENABLED: "true",
  AUTH_SECRET: "s".repeat(40),
  AUTH_RESEND_KEY: "re_test_key",
  AUTH_EMAIL_FROM: "Login <login@mail.example.com>",
  DATABASE_URL: "postgres://user:pw@db.example.com/app",
  APP_ORIGIN: "https://app.example.com",
};

describe("auth: environment", () => {
  it("is off, and reads nothing else, unless AUTH_ENABLED is exactly true", () => {
    expect(readAuthEnv({})).toEqual({ enabled: false });
    expect(readAuthEnv({ AUTH_ENABLED: "false", AUTH_SECRET: "x" })).toEqual({ enabled: false });
    expect(() => readAuthEnv({ AUTH_ENABLED: "yes" })).toThrow(EnvError);
    expect(() => readAuthEnv({ AUTH_ENABLED: "1" })).toThrow(EnvError);
  });

  it.each([
    ["a short secret", { AUTH_SECRET: "short" }],
    ["a resend key without the re_ prefix", { AUTH_RESEND_KEY: "sk_live_x" }],
    ["an unparseable database url", { DATABASE_URL: "not a url" }],
    ["plain http in production", { APP_ORIGIN: "http://app.example.com", NODE_ENV: "production" }],
  ])("refuses %s", (_label, override) => {
    expect(() => readAuthEnv({ ...ENV, ...override })).toThrow(EnvError);
  });

  it("names variables in an error and never their values", () => {
    const leaked = "super-secret-value-that-must-not-leak";
    try {
      readAuthEnv({ ...ENV, AUTH_SECRET: leaked.slice(0, 5), AUTH_RESEND_KEY: leaked, DATABASE_URL: `${leaked} not a url` });
      throw new Error("expected EnvError");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvError);
      const text = `${(error as Error).message} ${JSON.stringify((error as EnvError).variables)}`;
      expect(text).not.toContain(leaked);
      expect(text).not.toContain(ENV.DATABASE_URL);
      expect((error as EnvError).variables).toContain("AUTH_SECRET");
    }
  });

  it("exposes no secret through a NEXT_PUBLIC_ name", () => {
    const sources = ["src/config/env.ts", "src/auth/config.ts", "src/auth/index.ts"].map((file) =>
      readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), "utf8"),
    );
    for (const text of sources) expect(text).not.toMatch(/NEXT_PUBLIC_/);
  });
});

describe("auth: sign-in configuration", () => {
  const env = readAuthEnv(ENV);
  if (!env.enabled) throw new Error("test env must enable auth");
  const adapter = {} as never;

  it("uses database sessions with the PRD lifetime", () => {
    const config = buildAuthConfig(env, adapter);
    expect(config.session?.strategy).toBe("database");
  });

  it("uses a __Host- session cookie that is HttpOnly, Secure and SameSite=Lax over https", () => {
    const cookie = buildAuthConfig(env, adapter).cookies?.sessionToken;
    expect(cookie?.name?.startsWith("__Host-")).toBe(true);
    expect(cookie?.options).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    expect(cookie?.options).not.toHaveProperty("domain");
  });

  it("keeps the library default cookie over plain http (local development only)", () => {
    const local = readAuthEnv({ ...ENV, APP_ORIGIN: "http://localhost:3000" });
    if (!local.enabled) throw new Error("expected enabled");
    expect(buildAuthConfig(local, adapter).cookies).toBeUndefined();
  });

  it("offers magic link only, no password provider", () => {
    const providers = buildAuthConfig(env, adapter).providers.map((provider) => (typeof provider === "function" ? provider().id : provider.id));
    expect(providers).toEqual(["resend"]);
  });

  it.each([
    [{ status: "suspended" }, false],
    [{ status: "active", deletedAt: new Date() }, false],
    [{ status: "active", deletedAt: "2026-12-01T00:00:00Z" }, false],
    [{ status: "active", deletedAt: null }, true],
    [{}, true],
  ])("sign-in decision for %j is %s", (user, allowed) => {
    expect(isAccountAllowedToSignIn(user)).toBe(allowed);
  });

  // F-02: the status check runs only in the signIn callback, which Auth.js calls when a link is used. A user who is
  // suspended or deleted AFTER signing in keeps a valid database session for up to 30 days, and the offers API
  // (getUserId -> session.user.id) accepts it. Expected: the session callback must not hand out an identity for a
  // suspended or deleted account.
  it("F-02 an existing session of a suspended account does not yield a user id", async () => {
    const callback = buildAuthConfig(env, adapter).callbacks?.session as unknown as (params: unknown) => unknown;
    await expect(Promise.resolve().then(() => callback({
      session: { user: {}, expires: "2027-01-01T00:00:00.000Z" },
      user: { id: USER_A, status: "suspended", deletedAt: null },
    }))).rejects.toThrow("Account session is no longer allowed.");
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Platform controls AGENTS 6 requires on every feature
// ---------------------------------------------------------------------------------------------------------------

describe("platform: security headers (AGENTS 6)", () => {
  const MIDDLEWARE = ["src/middleware.ts", "middleware.ts"].map((file) => fileURLToPath(new URL(`../../${file}`, import.meta.url))).find((file) => existsSync(file));
  const declared = async (): Promise<string> => {
    const fromConfig = nextConfig.headers ? JSON.stringify(await nextConfig.headers()) : "";
    const fromMiddleware = MIDDLEWARE ? readFileSync(MIDDLEWARE, "utf8") : "";
    return `${fromConfig}\n${fromMiddleware}`.toLowerCase();
  };

  // F-03: headers are now set in next.config.ts (chore/root-config), so these are plain tests.
  for (const header of ["Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "Content-Security-Policy"]) {
    it(`F-03 sets ${header}`, async () => {
      expect(await declared()).toContain(header.toLowerCase());
    });
  }

  // Still open: Permissions-Policy is not set anywhere. This goes red when it is, which is the signal to make it a plain `it`.
  it.fails("F-03 sets Permissions-Policy", async () => {
    expect(await declared()).toContain("permissions-policy");
  });

  it("does not advertise the framework", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});

describe("platform: rate limiting (AGENTS 6)", () => {
  // F-05: no limiter exists. The sign-in endpoint will send a magic-link email to any address on every POST, so it can
  // be used to mail-bomb a third party and burn the Resend quota; offer creation is unbounded per user.
  it.fails("F-05 a repeated create by one user is eventually answered 429", async () => {
    const { handlers } = harness();
    let limited = false;
    for (let i = 0; i < 200 && !limited; i += 1) {
      limited = (await handlers.create(post("/api/v1/offers", { user: USER_A, body: validCreateBody() }))).status === 429;
    }
    expect(limited).toBe(true);
  });
});
