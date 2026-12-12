import { describe, expect, it } from "vitest";
import { APPLICATION_LIMIT_PER_USER_PER_DAY, TERMS_CONFIRM_HOURS } from "@/config/constants";
import { createApplyLimit } from "@/server/applications/apply-limit";
import { createApplicationHandlers } from "@/server/applications/handlers";
import { FakeApplicationRepository } from "@/server/applications/fake-repository.test-utils";
import { createApplicationService } from "@/server/applications/service";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { hashTerms } from "@/server/domain/terms-hash";
import type { Terms } from "@/server/domain/terms";
import { makeOfferRow, makeStartup, USER_A, USER_B } from "@/server/offers/fake-repository.test-utils";
import type { OfferRow } from "@/server/offers/repository";
import type { RateLimitStore } from "@/server/rate-limit/store";

const ORIGIN = "https://app.example.com";
const NOW = new Date("2026-12-03T12:00:00.000Z");
const OFFER_ID = "33333333-3333-4333-8333-333333333333";
const OFFER_2 = "33333333-3333-4333-8333-333333333334";
const USER_C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const USER_D = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const CREATOR_B = "bbbbbbbb-0000-4000-8000-bbbbbbbbbbbb";
const APP_B = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";
const APP_C = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa2";
const CREATOR_C = "cccccccc-0000-4000-8000-cccccccccccc";

function memoryStore(): RateLimitStore {
  const counts = new Map<string, number>();
  return {
    async increment(key, windowStart) {
      const id = `${key}|${windowStart.toISOString()}`;
      const count = (counts.get(id) ?? 0) + 1;
      counts.set(id, count);
      return { count, created: count === 1 };
    },
    async purgeBefore() {},
  };
}

function setup(initialUser: string | null = USER_B, offerChange: Partial<OfferRow> = {}) {
  const repo = new FakeApplicationRepository();
  const idempotencyStore = new FakeIdempotencyStore();
  const startup = makeStartup();
  repo.addOffer(makeOfferRow({ id: OFFER_ID, status: "live", slotsTotal: 2, ...offerChange }), startup);
  let counter = 0;
  const state = { user: initialUser, userLookups: 0 };
  const handlers = createApplicationHandlers({
    service: createApplicationService({
      repo,
      now: () => NOW,
      newId: () => `77777777-7777-4777-8777-${String(++counter).padStart(12, "0")}`,
      randomSuffix: () => "abcd",
    }),
    getUserId: async () => {
      state.userLookups += 1;
      return state.user;
    },
    appOrigin: ORIGIN,
    applyLimit: createApplyLimit({ store: memoryStore(), secret: "s".repeat(32), now: () => NOW }),

    idempotency: createIdempotencyRunner({ store: idempotencyStore, now: () => NOW, onHousekeepingError: () => {} }),
  });
  return { repo, handlers, state, idempotencyStore };
}

function setStatus(repo: FakeApplicationRepository, id: string, status: string): void {
  const current = repo.applications.get(id);
  if (!current) throw new Error(`no application ${id}`);
  repo.applications.set(id, { ...current, status });
}

// Every POST carries a fresh Idempotency-Key unless a test says otherwise (OQ-56: required on accept).
let keyCounter = 0;
const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { origin: ORIGIN, "idempotency-key": `key-${++keyCounter}`, ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

const applyBody = (change: Record<string, unknown> = {}) => ({
  pitch: "I make dev tool walkthroughs; 40k views avg on YouTube.",
  uses_product: "tried",
  uses_note: "Used the free tier last month.",
  work_links: ["https://youtube.com/watch?v=abc123"],
  platform: "youtube",
  handle: "@AlexMakesVideos",
  active_deals_self_reported: "0-2",
  display_name: "Alex Rivera",
  adult_attested: true,
  ...change,
});

const applyPath = `/api/v1/offers/${OFFER_ID}/applications`;
const acceptPath = (id: string) => `/api/v1/applications/${id}/accept`;
const declinePath = (id: string) => `/api/v1/applications/${id}/decline`;

// A creator (user B) who already has a profile and a submitted application.
function withApplication(initialUser: string | null = USER_A, offerChange: Partial<OfferRow> = {}) {
  const ctx = setup(initialUser, offerChange);
  ctx.repo.addCreator({ id: CREATOR_B, userId: USER_B, handle: "alex-rivera", displayName: "Alex Rivera" });
  ctx.repo.addApplication({ id: APP_B, offerId: OFFER_ID, creatorId: CREATOR_B });
  return ctx;
}

describe("POST /api/v1/offers/{id}/applications", () => {
  it("creates the application and the creator profile, and answers 201 (US-04)", async () => {
    const { handlers, repo } = setup(USER_B);
    const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.json();
    expect(body).toEqual({ application_id: expect.any(String), status: "submitted" });

    const application = repo.applications.get(body.application_id);
    expect(application).toMatchObject({
      offerId: OFFER_ID,
      status: "submitted",
      pitch: "I make dev tool walkthroughs; 40k views avg on YouTube.",
      usesProduct: "tried",
      usesNote: "Used the free tier last month.",
      workLinks: ["https://youtube.com/watch?v=abc123"],
      platform: "youtube",
      activeDealsSelfReported: "0-2",
      comprehensionNote: null,
    });
    const creator = [...repo.creators.values()];
    expect(creator).toHaveLength(1);
    expect(creator[0]).toMatchObject({ userId: USER_B, handle: "alex-rivera", displayName: "Alex Rivera" });
    expect(application?.creatorId).toBe(creator[0]?.id);
    expect(repo.attested.get(USER_B)).toEqual(NOW);
  });

  it("writes an audit row for the profile and the application", async () => {
    const { handlers, repo } = setup(USER_B);
    await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    expect(repo.audit.map((entry) => [entry.action, entry.entityType])).toEqual([
      ["creator.create", "creator"],
      ["application.create", "application"],
    ]);
    expect(repo.audit.every((entry) => entry.actorUserId === USER_B && /^req_/.test(entry.requestId))).toBe(true);
    expect(repo.audit[1]).toMatchObject({ before: null, after: { status: "submitted", offer_id: OFFER_ID } });
  });

  it("does not use up a slot: that happens when the founder accepts", async () => {
    const { handlers, repo } = setup(USER_B);
    await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(0);
  });

  it("asks for a display name and the 18+ attestation on the first application, and stores nothing without them", async () => {
    const { handlers, repo } = setup(USER_B);
    const noName = await handlers.apply(post(applyPath, applyBody({ display_name: undefined })), OFFER_ID);
    expect(noName.status).toBe(422);
    expect((await noName.json()).error.details).toContainEqual(expect.objectContaining({ field: "display_name", rule: "required" }));

    const noAttest = await handlers.apply(post(applyPath, applyBody({ adult_attested: undefined })), OFFER_ID);
    expect(noAttest.status).toBe(422);
    expect((await noAttest.json()).error.details).toContainEqual(expect.objectContaining({ field: "adult_attested", rule: "required" }));

    const no = await handlers.apply(post(applyPath, applyBody({ adult_attested: false })), OFFER_ID);
    expect(no.status).toBe(422);
    expect(repo.applications.size).toBe(0);
    expect(repo.creators.size).toBe(0);
    expect(repo.attested.size).toBe(0);
  });

  it("does not ask a returning creator for either again", async () => {
    const { handlers, repo } = setup(USER_B);
    repo.addCreator({ id: CREATOR_B, userId: USER_B, handle: "alex-rivera" });
    const response = await handlers.apply(post(applyPath, applyBody({ display_name: undefined, adult_attested: undefined })), OFFER_ID);
    expect(response.status).toBe(201);
    expect(repo.creators.size).toBe(1);
    expect(repo.audit.map((entry) => entry.action)).toEqual(["application.create"]);
  });

  it("returns the existing application with 200 on a repeat, and writes nothing", async () => {
    const { handlers, repo } = setup(USER_B);
    const first = await (await handlers.apply(post(applyPath, applyBody()), OFFER_ID)).json();
    const auditAfterFirst = repo.audit.length;
    const again = await handlers.apply(post(applyPath, applyBody({ pitch: "A different pitch" })), OFFER_ID);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(first);
    expect(repo.applications.size).toBe(1);
    expect(repo.audit).toHaveLength(auditAfterFirst);
    expect([...repo.applications.values()][0]?.pitch).toBe("I make dev tool walkthroughs; 40k views avg on YouTube.");
  });

  it("returns the existing application even after the offer has filled", async () => {
    const { handlers, repo } = setup(USER_B);
    await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    const row = repo.offers.get(OFFER_ID);
    if (row) repo.offers.set(OFFER_ID, { ...row, offer: { ...row.offer, status: "filled", slotsFilled: 2 } });
    const again = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    expect(again.status).toBe(200);
  });

  it("allows 20 applications a day per user and answers 429 with Retry-After on the 21st, writing nothing (PRD 11.3)", async () => {
    const { handlers, repo } = setup(USER_B, { slotsTotal: 50 });
    for (let i = 0; i < APPLICATION_LIMIT_PER_USER_PER_DAY; i += 1) {
      const ok = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      expect([200, 201]).toContain(ok.status);
    }
    const before = repo.applications.size;
    const refused = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(repo.applications.size).toBe(before);
  });

  it("does not spend the allowance on a request that fails validation", async () => {
    const { handlers } = setup(USER_B, { slotsTotal: 50 });
    for (let i = 0; i < APPLICATION_LIMIT_PER_USER_PER_DAY + 2; i += 1) {
      expect((await handlers.apply(post(applyPath, applyBody({ platform: "nope" })), OFFER_ID)).status).toBe(422);
    }
    expect((await handlers.apply(post(applyPath, applyBody()), OFFER_ID)).status).toBe(201);
  });

  it("answers 409, not a crash, for a live-status offer whose slots_total or platforms is null (R3)", async () => {
    for (const change of [{ slotsTotal: null }, { platforms: null }]) {
      const { handlers, repo } = setup(USER_B, change);
      const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      expect(response.status).toBe(409);
      expect(repo.applications.size).toBe(0);
    }
  });

  it("treats a parallel second click as a repeat: one application exists and the answer is 200 or 201 with it", async () => {
    const { handlers, repo } = setup(USER_B);
    repo.beforeCreate = () => {
      repo.beforeCreate = null;
      repo.addCreator({ id: CREATOR_B, userId: USER_B, handle: "alex-rivera" });
      repo.addApplication({ id: APP_B, offerId: OFFER_ID, creatorId: CREATOR_B });
    };
    const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    expect(response.status).toBe(200);
    expect((await response.json()).application_id).toBe(APP_B);
    expect(repo.applications.size).toBe(1);
    expect(repo.creators.size).toBe(1);
  });

  describe("US-04 application fields (B2)", () => {
    const withAngles = (change: Partial<OfferRow> = {}) => ({
      angleCards: [
        { hook: "I stopped sending invoices manually", reference_url: null },
        { hook: "Invoices in under a minute", reference_url: null },
      ],
      ...change,
    });

    it("stores the angle pick, the handle (lower-cased, @ dropped, self-reported), formats and audience countries", async () => {
      const { handlers, repo } = setup(USER_B, withAngles());
      const response = await handlers.apply(
        post(applyPath, applyBody({ angle_index: 1, formats: ["Short video", "Tutorial"], audience_countries: ["us", "gb"] })),
        OFFER_ID,
      );
      expect(response.status).toBe(201);
      const application = [...repo.applications.values()][0];
      const creator = [...repo.creators.values()][0];
      const account = [...repo.socialAccounts.values()][0];
      expect(application?.angleIndex).toBe(1);
      expect(application?.socialAccountId).toBe(account?.id);
      expect(account).toMatchObject({ platform: "youtube", handle: "alexmakesvideos", creatorId: creator?.id });
      expect(creator).toMatchObject({ formats: ["Short video", "Tutorial"], audienceCountries: ["US", "GB"], activeDealsBand: "0-2" });
    });

    it("accepts null or no angle_index as 'my own', and the optional fields left out", async () => {
      const { handlers, repo } = setup(USER_B, withAngles());
      const body = applyBody({ angle_index: null, active_deals_self_reported: null });
      const response = await handlers.apply(post(applyPath, body), OFFER_ID);
      expect(response.status).toBe(201);
      expect([...repo.applications.values()][0]?.angleIndex).toBeNull();
      expect([...repo.creators.values()][0]).toMatchObject({ formats: [], audienceCountries: [], activeDealsBand: null });
    });

    it("rejects an angle that the offer does not have, and writes nothing", async () => {
      const { handlers, repo } = setup(USER_B, withAngles());
      const response = await handlers.apply(post(applyPath, applyBody({ angle_index: 2 })), OFFER_ID);
      expect(response.status).toBe(422);
      expect(repo.applications.size).toBe(0);
      expect(repo.creators.size).toBe(0);
    });

    it("rejects an offer with no angle cards when an angle is picked", async () => {
      const { handlers } = setup(USER_B);
      expect((await handlers.apply(post(applyPath, applyBody({ angle_index: 0 })), OFFER_ID)).status).toBe(422);
    });

    it.each([
      ["a missing handle", { handle: undefined }],
      ["an empty handle", { handle: "  " }],
      ["a handle with a space", { handle: "alex rivera" }],
      ["a handle with a slash", { handle: "alex/rivera" }],
      ["a 65-character handle", { handle: "a".repeat(65) }],
      ["a fourth audience country", { audience_countries: ["US", "GB", "DE", "FR"] }],
      ["a repeated audience country", { audience_countries: ["US", "us"] }],
      ["a country that is not two letters", { audience_countries: ["USA"] }],
      ["an angle_index of 3", { angle_index: 3 }],
      ["a negative angle_index", { angle_index: -1 }],
      ["a repeated format", { formats: ["Video", "video"] }],
      ["an empty format", { formats: [""] }],
      ["a pitch over 500 characters", { pitch: "x".repeat(501) }],
      ["no work links", { work_links: [] }],
      ["more than MAX_WORK_LINKS links", { work_links: Array.from({ length: 6 }, (_, i) => `https://example.com/${i}`) }],
      ["a non-https work link", { work_links: ["http://example.com/a"] }],
      ["an unknown key", { status: "accepted" }],
    ])("answers 422 for %s", async (_name, change) => {
      const { handlers, repo } = setup(USER_B, withAngles());
      const response = await handlers.apply(post(applyPath, applyBody(change as Record<string, unknown>)), OFFER_ID);
      expect(response.status).toBe(422);
      expect(repo.applications.size).toBe(0);
    });

    it("answers 409 'Already claimed' when another creator holds the handle on that platform, and writes nothing", async () => {
      const { handlers, repo } = setup(USER_B);
      repo.addCreator({ id: CREATOR_C, userId: USER_C, handle: "carol" });
      repo.socialAccounts.set("sa-1", { id: "sa-1", creatorId: CREATOR_C, platform: "youtube", handle: "alexmakesvideos" });
      const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ error: { message: "Already claimed. Contact support." } });
      expect(repo.applications.size).toBe(0);
      expect(repo.creators.has(CREATOR_C)).toBe(true);
      expect(repo.creators.size).toBe(1);
    });

    it("reuses the creator's own social account on a later application, and adds no second row", async () => {
      const { handlers, repo } = setup(USER_B);
      repo.addOffer(makeOfferRow({ id: OFFER_2, slug: "second-abcd", status: "live", slotsTotal: 2 }), makeStartup());
      await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      const second = await handlers.apply(post(`/api/v1/offers/${OFFER_2}/applications`, applyBody()), OFFER_2);
      expect(second.status).toBe(201);
      expect(repo.socialAccounts.size).toBe(1);
      const applications = [...repo.applications.values()];
      expect(applications[0]?.socialAccountId).toBe(applications[1]?.socialAccountId);
    });

    it("updates an existing profile with the fields given, and keeps the ones left out", async () => {
      const { handlers, repo } = setup(USER_B);
      repo.addCreator({ id: CREATOR_B, userId: USER_B, handle: "alex-rivera", formats: ["Podcast"], audienceCountries: ["DE"], activeDealsBand: "3-5" });
      const response = await handlers.apply(
        post(applyPath, applyBody({ formats: ["Short video"], audience_countries: [], active_deals_self_reported: null })),
        OFFER_ID,
      );
      expect(response.status).toBe(201);
      expect(repo.creators.get(CREATOR_B)).toMatchObject({ formats: ["Short video"], audienceCountries: ["DE"], activeDealsBand: "3-5" });
    });

    it("a repeat application returns the existing one with 200 and creates no second row or account", async () => {
      const { handlers, repo } = setup(USER_B);
      await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      const again = await handlers.apply(post(applyPath, applyBody({ pitch: "A different pitch" })), OFFER_ID);
      expect(again.status).toBe(200);
      expect(repo.applications.size).toBe(1);
      expect(repo.socialAccounts.size).toBe(1);
      expect([...repo.applications.values()][0]?.pitch).toBe("I make dev tool walkthroughs; 40k views avg on YouTube.");
    });
  });

  it("gives a second applicant with the same name a different handle", async () => {
    const { handlers, repo, state } = setup(USER_B);
    await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    state.user = USER_C;
    await handlers.apply(post(applyPath, applyBody({ handle: "second-channel" })), OFFER_ID);
    expect([...repo.creators.values()].map((creator) => creator.handle).sort()).toEqual(["alex-rivera", "alex-rivera-abcd"]);
  });

  it("makes a valid handle from a short or odd name", async () => {
    for (const [name, expected] of [
      ["Al", /^al-abcd$/],
      ["\u{1F600}\u{1F600}", /^creator$/],
      ["Zo\u00eb O'Brien", /^zoe-o-brien$/],
      ["A".repeat(60), /^a{25}-abcd$|^a{25}$/],
    ] as const) {
      const { handlers, repo } = setup(USER_B);
      const response = await handlers.apply(post(applyPath, applyBody({ display_name: name })), OFFER_ID);
      expect(response.status, name).toBe(201);
      const handle = [...repo.creators.values()][0]?.handle ?? "";
      expect(handle, name).toMatch(expected);
      expect(handle, name).toMatch(/^[a-z0-9-]{3,30}$/);
    }
  });

  it("gives up with 500 after repeated handle clashes and writes nothing", async () => {
    const { handlers, repo } = setup(USER_B);
    repo.addCreator({ id: CREATOR_C, userId: USER_C, handle: "alex-rivera" });
    repo.addCreator({ id: "dddddddd-0000-4000-8000-dddddddddddd", userId: USER_D, handle: "alex-rivera-abcd" });
    const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
    expect(response.status).toBe(500);
    expect(repo.applications.size).toBe(0);
    expect(repo.attested.size).toBe(0);
  });

  describe("who and when", () => {
    it("answers 401 when nobody is signed in", async () => {
      const { handlers, repo } = setup(null);
      const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      expect(response.status).toBe(401);
      expect(repo.applications.size).toBe(0);
    });

    it("answers 403 for another origin, before it looks at the session", async () => {
      const { handlers, state } = setup(USER_B);
      const response = await handlers.apply(post(applyPath, applyBody(), { origin: "https://evil.example.com" }), OFFER_ID);
      expect(response.status).toBe(403);
      expect(state.userLookups).toBe(0);
    });

    it("answers 403 when a founder applies to their own offer", async () => {
      const { handlers, repo } = setup(USER_A);
      const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      expect(response.status).toBe(403);
      expect(repo.applications.size).toBe(0);
    });

    it("answers 404 for a draft or unpaid offer, so its id cannot be probed", async () => {
      for (const status of ["draft", "pending_payment"] as const) {
        const { handlers } = setup(USER_B, { status });
        const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
        expect(response.status, status).toBe(404);
      }
    });

    it.each(["paused", "filled", "expired", "closed"] as const)("answers 409 for a %s offer", async (status) => {
      const { handlers, repo } = setup(USER_B, { status });
      const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      expect(response.status).toBe(409);
      expect((await response.json()).error.code).toBe("state_conflict");
      expect(repo.applications.size).toBe(0);
    });

    it("answers 409 when every slot is taken", async () => {
      const { handlers, repo } = setup(USER_B, { slotsFilled: 2 });
      const response = await handlers.apply(post(applyPath, applyBody()), OFFER_ID);
      expect(response.status).toBe(409);
      expect((await response.json()).error.message).toBe("All spots are filled.");
      expect(repo.applications.size).toBe(0);
    });

    it("answers 404 for an unknown offer and for an id that is not a UUID", async () => {
      const { handlers } = setup(USER_B);
      const unknown = "99999999-9999-4999-8999-999999999999";
      expect((await handlers.apply(post(`/api/v1/offers/${unknown}/applications`, applyBody()), unknown)).status).toBe(404);
      expect((await handlers.apply(post(applyPath, applyBody()), "make-videos-abcd")).status).toBe(404);
    });
  });

  describe("validation", () => {
    it("answers 422 when the offer does not look for the platform", async () => {
      const { handlers, repo } = setup(USER_B);
      const response = await handlers.apply(post(applyPath, applyBody({ platform: "tiktok" })), OFFER_ID);
      expect(response.status).toBe(422);
      expect((await response.json()).error.details).toContainEqual(expect.objectContaining({ field: "platform", rule: "not_offered" }));
      expect(repo.applications.size).toBe(0);
    });

    it.each([
      ["a pitch over 500 characters", { pitch: "a".repeat(501) }, "pitch"],
      ["an empty pitch", { pitch: "  " }, "pitch"],
      ["no links", { work_links: [] }, "work_links"],
      ["an http link", { work_links: ["http://example.com"] }, "work_links.0"],
      ["a javascript: link", { work_links: ["javascript:alert(1)"] }, "work_links.0"],
      ["an unknown answer", { uses_product: "maybe" }, "uses_product"],
      ["an unknown platform", { platform: "myspace" }, "platform"],
      ["an unknown band", { active_deals_self_reported: "10" }, "active_deals_self_reported"],
    ])("rejects %s", async (_label, change, field) => {
      const { handlers, repo } = setup(USER_B);
      const response = await handlers.apply(post(applyPath, applyBody(change)), OFFER_ID);
      expect(response.status).toBe(422);
      expect((await response.json()).error.details.map((d: { field: string }) => d.field)).toContain(field);
      expect(repo.applications.size).toBe(0);
    });

    it.each(["status", "creator_id", "offer_id", "id", "user_id", "social_account_id", "decided_at"])(
      "rejects %s in the body, so a client cannot set server fields or act as another tenant",
      async (field) => {
        const { handlers, repo } = setup(USER_B);
        const response = await handlers.apply(post(applyPath, applyBody({ [field]: USER_C })), OFFER_ID);
        expect(response.status).toBe(422);
        expect((await response.json()).error.details).toContainEqual(expect.objectContaining({ field, rule: "unknown_field" }));
        expect(repo.applications.size).toBe(0);
      },
    );

    it("rejects a body that is not JSON, not an object, the wrong content type, or too large", async () => {
      const { handlers } = setup(USER_B);
      expect((await handlers.apply(post(applyPath, "{nope"), OFFER_ID)).status).toBe(422);
      expect((await handlers.apply(post(applyPath, "[]"), OFFER_ID)).status).toBe(422);
      expect((await handlers.apply(post(applyPath, JSON.stringify(applyBody()), { "content-type": "text/plain" }), OFFER_ID)).status).toBe(422);
      const large = await handlers.apply(post(applyPath, applyBody({ pitch: "a".repeat(300 * 1024) })), OFFER_ID);
      expect(large.status).toBe(422);
      expect((await large.json()).error.details[0].rule).toBe("too_large");
    });
  });
});

describe("POST /api/v1/applications/{id}/accept: Idempotency-Key (OQ-56)", () => {
  const acceptRequest = (key: string | null, body?: unknown) => {
    const request = post(acceptPath(APP_B), body);
    if (key === null) request.headers.delete("idempotency-key");
    else request.headers.set("idempotency-key", key);
    return request;
  };

  it("answers 422 naming Idempotency-Key when it is missing, and accepts nothing", async () => {
    const { handlers, repo } = withApplication();
    const response = await handlers.accept(acceptRequest(null), APP_B);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: { code: "validation_error", details: [{ field: "Idempotency-Key", rule: "required" }] },
    });
    expect(repo.deals.size).toBe(0);
    expect(repo.applications.get(APP_B)?.status).toBe("submitted");
  });

  it("a repeat with the same key replays the first 201 (same deal id), and creates no second deal", async () => {
    const { handlers, repo } = withApplication();
    const first = await handlers.accept(acceptRequest("acc-1"), APP_B);
    const second = await handlers.accept(acceptRequest("acc-1"), APP_B);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.headers.get("idempotent-replayed")).toBe("true");
    expect(await second.json()).toEqual(await first.json());
    expect(repo.deals.size).toBe(1);
  });

  it("the same key with a different body (promo code) is 422 and changes nothing more", async () => {
    const { handlers, repo } = withApplication();
    await handlers.accept(acceptRequest("acc-1", { promo_code: null }), APP_B);
    const changed = await handlers.accept(acceptRequest("acc-1", { promo_code: "OTHER" }), APP_B);
    expect(changed.status).toBe(422);
    expect(await changed.json()).toMatchObject({ error: { details: [{ field: "Idempotency-Key", rule: "key_reused" }] } });
    expect(repo.deals.size).toBe(1);
  });

  it("a different key after accepting is a new request: the existing deal comes back as 200", async () => {
    const { handlers } = withApplication();
    await handlers.accept(acceptRequest("acc-1"), APP_B);
    const again = await handlers.accept(acceptRequest("acc-2"), APP_B);
    expect(again.status).toBe(200);
    expect(again.headers.get("idempotent-replayed")).toBeNull();
  });

  it("decline and apply do not require the header", async () => {
    const decline = withApplication();
    const declineRequest = post(declinePath(APP_B));
    declineRequest.headers.delete("idempotency-key");
    expect((await decline.handlers.decline(declineRequest, APP_B)).status).toBe(200);

    const apply = setup(USER_B);
    const applyRequest = post(applyPath, applyBody());
    applyRequest.headers.delete("idempotency-key");
    expect((await apply.handlers.apply(applyRequest, OFFER_ID)).status).toBe(201);
  });
});

describe("accepting terms that pay on a metric with no verified source (founder ruling 8 Dec 2026, OQ-S4)", () => {
  const terms = (bonus: Record<string, unknown>) => ({ currency: "USD", deliverablesTotal: 5, baseCents: 50000, totalCapCents: 100000, bonus: { capCents: 50000, ...bonus } });
  const ladders = {
    customers: { customers: { tiers: [{ threshold: 5, amountCents: 5000 }] } },
    revenue: { revenue: { tiers: [{ threshold: 100000, amountCents: 5000 }] } },
  };

  for (const metric of ["customers", "revenue"] as const) {
    it(`refuses a ${metric} ladder with 422 and the stable rule, and creates no deal`, async () => {
      const { handlers, repo } = withApplication(USER_A, { terms: terms(ladders[metric]), commercialSource: "stripe" });
      const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
      expect(response.status).toBe(422);
      const body = await response.json();
      expect(body.error.code).toBe("validation_error");
      expect(body.error.details).toEqual([{ field: `terms.bonus.${metric}`, rule: "unverified_metric_source", message: expect.stringContaining(metric) }]);
      expect(body.error.message).not.toMatch(/\$|\d/);
      expect(repo.deals.size).toBe(0);
      expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(0);
    });
  }

  it("accepts a views ladder and a conversion ladder", async () => {
    const views = { views: { mode: "best_deliverable_only", minViewsGate: 0, tiers: [{ thresholdViews: 1000, amountCents: 5000 }] } };
    const conversions = { conversions: { event: "signup", perConversionCents: 500, maxPaidConversions: 10 } };
    const { handlers } = withApplication(USER_A, { terms: terms({ ...views, ...conversions }) });
    expect((await handlers.accept(post(acceptPath(APP_B)), APP_B)).status).toBe(201);
  });

  it("does not touch a deal that was already accepted: the same accept returns it", async () => {
    const { handlers, repo } = withApplication();
    const first = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(first.status).toBe(201);
    const row = repo.offers.get(OFFER_ID);
    if (row) repo.offers.set(OFFER_ID, { ...row, offer: { ...row.offer, terms: terms(ladders.customers) } });
    const again = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(again.status).toBe(200);
    expect(repo.deals.size).toBe(1);
  });
});

describe("POST /api/v1/applications/{id}/accept", () => {
  it("creates a deal with frozen terms and answers 201 (US-05)", async () => {
    const { handlers, repo } = withApplication();
    const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.json();
    expect(body).toEqual({ deal_id: expect.any(String), terms_hash: expect.stringMatching(/^[0-9a-f]{64}$/), deliverables: [] });

    const deal = repo.deals.get(body.deal_id);
    expect(deal).toMatchObject({
      offerId: OFFER_ID,
      applicationId: APP_B,
      creatorId: CREATOR_B,
      status: "awaiting_confirmation",
      termsHash: body.terms_hash,
      measurementDays: 14,
      attributionDays: 14,
      linkMode: "wrapper",
      promoCode: null,
    });
    expect(deal?.startupId).toBe(repo.offers.get(OFFER_ID)?.startup.id);
  });

  it("freezes the offer's terms exactly, with a hash that matches (INV-13)", async () => {
    const { handlers, repo } = withApplication();
    const terms = repo.offers.get(OFFER_ID)?.offer.terms as Terms;
    const body = await (await handlers.accept(post(acceptPath(APP_B)), APP_B)).json();
    const deal = repo.deals.get(body.deal_id);
    expect(deal?.termsSnapshot).toEqual(terms);
    expect(hashTerms(deal?.termsSnapshot as Terms)).toBe(deal?.termsHash);
    expect(deal?.canonVersion).toBe(1);
    expect(body.terms_hash).toBe(hashTerms(terms));
  });

  it("keeps the frozen terms when the offer is edited afterwards", async () => {
    const { handlers, repo } = withApplication();
    const before = repo.offers.get(OFFER_ID)?.offer.terms as Terms;
    const body = await (await handlers.accept(post(acceptPath(APP_B)), APP_B)).json();
    const row = repo.offers.get(OFFER_ID);
    if (row) repo.offers.set(OFFER_ID, { ...row, offer: { ...row.offer, terms: { ...before, baseCents: 999_999 } } });
    const deal = repo.deals.get(body.deal_id);
    expect((deal?.termsSnapshot as Terms).baseCents).toBe(before.baseCents);
    expect(hashTerms(deal?.termsSnapshot as Terms)).toBe(body.terms_hash);
  });

  it("takes a slot, marks the application accepted, and gives the creator 72 hours to confirm", async () => {
    const { handlers, repo } = withApplication();
    await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(1);
    expect(repo.offers.get(OFFER_ID)?.offer.status).toBe("live");
    expect(repo.applications.get(APP_B)).toMatchObject({ status: "accepted", decidedAt: NOW });
    const deal = [...repo.deals.values()][0];
    expect(deal?.acceptedAt).toEqual(NOW);
    expect((deal?.confirmBy.getTime() ?? 0) - NOW.getTime()).toBe(TERMS_CONFIRM_HOURS * 60 * 60 * 1000);
  });

  it("closes the offer to new creators when it takes the last slot, through the state machine", async () => {
    const { handlers, repo } = withApplication(USER_A, { slotsTotal: 1 });
    await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(repo.offers.get(OFFER_ID)?.offer).toMatchObject({ slotsFilled: 1, status: "filled" });
    expect(repo.audit.map((entry) => entry.action)).toEqual(["application.transition", "deal.create", "offer.transition"]);
    expect(repo.audit[2]).toMatchObject({ before: { status: "live" }, after: { status: "filled", slots_filled: 1 } });
  });

  it("writes an audit row for the application and the deal, and none for the offer when it still has room", async () => {
    const { handlers, repo } = withApplication();
    const body = await (await handlers.accept(post(acceptPath(APP_B)), APP_B)).json();
    expect(repo.audit.map((entry) => [entry.action, entry.entityType])).toEqual([
      ["application.transition", "application"],
      ["deal.create", "deal"],
    ]);
    expect(repo.audit[0]).toMatchObject({ actorUserId: USER_A, before: { status: "submitted" }, after: { status: "accepted", deal_id: body.deal_id } });
    expect(repo.audit[1]).toMatchObject({ before: null, after: { status: "awaiting_confirmation", terms_hash: body.terms_hash } });
  });

  it("is idempotent: a second accept returns the same deal with 200 and changes nothing", async () => {
    const { handlers, repo } = withApplication();
    const first = await (await handlers.accept(post(acceptPath(APP_B)), APP_B)).json();
    const audits = repo.audit.length;
    const again = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(first);
    expect(repo.deals.size).toBe(1);
    expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(1);
    expect(repo.audit).toHaveLength(audits);
  });

  it("does not accept a third creator when two slots are filled: 'All spots are filled', nothing changes", async () => {
    const { handlers, repo } = withApplication(USER_A, { slotsTotal: 2, slotsFilled: 2 });
    const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(response.status).toBe(409);
    expect((await response.json()).error.message).toBe("All spots are filled.");
    expect(repo.deals.size).toBe(0);
    expect(repo.applications.get(APP_B)?.status).toBe("submitted");
    expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(2);
    expect(repo.audit).toHaveLength(0);
  });

  it("serialises two accepts for the last slot: one wins, the other is told the offer is full", async () => {
    const { handlers, repo } = withApplication(USER_A, { slotsTotal: 1 });
    repo.addCreator({ id: CREATOR_C, userId: USER_C, handle: "sam" });
    repo.addApplication({ id: APP_C, offerId: OFFER_ID, creatorId: CREATOR_C });
    const first = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    const second = await handlers.accept(post(acceptPath(APP_C)), APP_C);
    expect([first.status, second.status]).toEqual([201, 409]);
    expect(repo.deals.size).toBe(1);
    expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(1);
    expect(repo.applications.get(APP_C)?.status).toBe("submitted");
  });

  it("returns the existing deal when a parallel accept won the race after the checks passed", async () => {
    const { handlers, repo } = withApplication();
    repo.beforeAccept = () => {
      repo.beforeAccept = null;
      repo.addDeal({ id: "dededede-0000-4000-8000-dededededede", startupId: repo.offers.get(OFFER_ID)?.startup.id ?? "", applicationId: APP_B, offerId: OFFER_ID, termsHash: "f".repeat(64) });
      setStatus(repo, APP_B, "accepted");
    };
    const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ deal_id: "dededede-0000-4000-8000-dededededede", terms_hash: "f".repeat(64) });
    expect(repo.deals.size).toBe(1);
  });

  it.each(["declined", "withdrawn", "auto_closed"])("answers 409 for an application that is %s", async (status) => {
    const { handlers, repo } = withApplication();
    setStatus(repo, APP_B, status);
    const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(response.status).toBe(409);
    expect((await response.json()).error.details.allowed).toEqual([]);
    expect(repo.deals.size).toBe(0);
  });

  it("answers 409 when the offer is no longer live", async () => {
    const { handlers, repo } = withApplication(USER_A, { status: "paused" });
    const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(response.status).toBe(409);
    expect(repo.deals.size).toBe(0);
  });

  it("answers 409, not a crash, for a live-status offer whose slots_total is null (R3), and changes nothing", async () => {
    const { handlers, repo } = withApplication(USER_A, { slotsTotal: null });
    const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(response.status).toBe(409);
    expect(repo.deals.size).toBe(0);
    expect(repo.applications.get(APP_B)?.status).toBe("submitted");
  });

  it("answers 422, not a crash, when the offer's deliverable_type or terms are null (R3), and changes nothing", async () => {
    for (const change of [{ deliverableType: null }, { terms: null }]) {
      const { handlers, repo } = withApplication(USER_A, change);
      const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
      expect(response.status).toBe(422);
      expect(repo.deals.size).toBe(0);
      expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(0);
    }
  });

  it("refuses to freeze terms that cannot be settled, and changes nothing", async () => {
    const { handlers, repo } = withApplication(USER_A, { terms: { currency: "USD", deliverablesTotal: 5, baseCents: 100, totalCapCents: 100000, bonus: { capCents: 0 } } });
    const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
    expect(response.status).toBe(422);
    expect(repo.deals.size).toBe(0);
    expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(0);
    expect(repo.applications.get(APP_B)?.status).toBe("submitted");
  });

  describe("promo codes (US-05 'Promo code per creator')", () => {
    it("asks for the code when the offer uses them", async () => {
      const { handlers, repo } = withApplication(USER_A, { usesPromoCodes: true });
      const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
      expect(response.status).toBe(422);
      expect((await response.json()).error.details).toContainEqual(expect.objectContaining({ field: "promo_code", rule: "required" }));
      expect(repo.deals.size).toBe(0);
    });

    it("records the code on the deal", async () => {
      const { handlers, repo } = withApplication(USER_A, { usesPromoCodes: true });
      const response = await handlers.accept(post(acceptPath(APP_B), { promo_code: "ALEX20" }), APP_B);
      expect(response.status).toBe(201);
      expect([...repo.deals.values()][0]?.promoCode).toBe("ALEX20");
    });

    it("refuses a code when the offer does not use them", async () => {
      const { handlers, repo } = withApplication();
      const response = await handlers.accept(post(acceptPath(APP_B), { promo_code: "ALEX20" }), APP_B);
      expect(response.status).toBe(422);
      expect((await response.json()).error.details).toContainEqual(expect.objectContaining({ field: "promo_code", rule: "not_used" }));
      expect(repo.deals.size).toBe(0);
    });

    it("blocks a code another of the founder's deals uses, case-insensitively, and names that deal", async () => {
      const { handlers, repo } = withApplication(USER_A, { usesPromoCodes: true });
      const startupId = repo.offers.get(OFFER_ID)?.startup.id ?? "";
      repo.addDeal({ id: "dededede-0000-4000-8000-dededededede", startupId, promoCode: "alex20", status: "active" });
      const response = await handlers.accept(post(acceptPath(APP_B), { promo_code: "ALEX20" }), APP_B);
      expect(response.status).toBe(422);
      const body = await response.json();
      expect(body.error.details).toContainEqual(expect.objectContaining({ field: "promo_code", rule: "taken" }));
      expect(body.conflicting_deal_id).toBe("dededede-0000-4000-8000-dededededede");
      expect(repo.deals.size).toBe(1);
      expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(0);
    });

    it("lets a cancelled deal's code be used again", async () => {
      const { handlers, repo } = withApplication(USER_A, { usesPromoCodes: true });
      const startupId = repo.offers.get(OFFER_ID)?.startup.id ?? "";
      repo.addDeal({ id: "dededede-0000-4000-8000-dededededede", startupId, promoCode: "ALEX20", status: "cancelled" });
      expect((await handlers.accept(post(acceptPath(APP_B), { promo_code: "ALEX20" }), APP_B)).status).toBe(201);
    });

    it("blocks a code that was taken between the check and the write", async () => {
      const { handlers, repo } = withApplication(USER_A, { usesPromoCodes: true });
      const startupId = repo.offers.get(OFFER_ID)?.startup.id ?? "";
      repo.beforeAccept = () => {
        repo.beforeAccept = null;
        repo.addDeal({ id: "dededede-0000-4000-8000-dededededede", startupId, promoCode: "ALEX20" });
      };
      const response = await handlers.accept(post(acceptPath(APP_B), { promo_code: "ALEX20" }), APP_B);
      expect(response.status).toBe(422);
      expect(repo.deals.size).toBe(1);
      expect(repo.applications.get(APP_B)?.status).toBe("submitted");
    });

    it("allows the same code for a different founder's startup", async () => {
      const { handlers, repo } = withApplication(USER_A, { usesPromoCodes: true });
      repo.addDeal({ id: "dededede-0000-4000-8000-dededededede", startupId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", promoCode: "ALEX20" });
      expect((await handlers.accept(post(acceptPath(APP_B), { promo_code: "ALEX20" }), APP_B)).status).toBe(201);
    });
  });

  describe("who may accept (PRD 10.10, cross-tenant)", () => {
    it("answers 401 when nobody is signed in", async () => {
      const { handlers, repo } = withApplication(null);
      expect((await handlers.accept(post(acceptPath(APP_B)), APP_B)).status).toBe(401);
      expect(repo.deals.size).toBe(0);
    });

    it("answers 404 to a user who is neither the offer's owner nor the applicant", async () => {
      const { handlers, repo } = withApplication(USER_D);
      const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
      expect(response.status).toBe(404);
      expect(repo.deals.size).toBe(0);
      expect(repo.applications.get(APP_B)?.status).toBe("submitted");
    });

    it("answers 403 to the applicant, who can see the application but not decide it", async () => {
      const { handlers, repo } = withApplication(USER_B);
      const response = await handlers.accept(post(acceptPath(APP_B)), APP_B);
      expect(response.status).toBe(403);
      expect(repo.deals.size).toBe(0);
    });

    it("answers 404 to a founder of another startup", async () => {
      const { handlers, repo } = withApplication(USER_C);
      expect((await handlers.accept(post(acceptPath(APP_B)), APP_B)).status).toBe(404);
      expect(repo.deals.size).toBe(0);
    });

    it("answers 403 for another origin, before it looks at the session", async () => {
      const { handlers, state } = withApplication();
      const response = await handlers.accept(post(acceptPath(APP_B), undefined, { origin: "https://evil.example.com" }), APP_B);
      expect(response.status).toBe(403);
      expect(state.userLookups).toBe(0);
    });

    it("answers 404 for an unknown application and for an id that is not a UUID", async () => {
      const { handlers } = withApplication();
      const unknown = "99999999-9999-4999-8999-999999999999";
      expect((await handlers.accept(post(acceptPath(unknown)), unknown)).status).toBe(404);
      expect((await handlers.accept(post(acceptPath("x")), "x")).status).toBe(404);
    });
  });

  describe("body", () => {
    it("accepts no body at all, and an empty object", async () => {
      const a = withApplication();
      expect((await a.handlers.accept(post(acceptPath(APP_B)), APP_B)).status).toBe(201);
      const b = withApplication();
      expect((await b.handlers.accept(post(acceptPath(APP_B), {}), APP_B)).status).toBe(201);
    });

    it.each(["terms", "terms_hash", "status", "deal_id", "slots_filled", "application_id"])("rejects %s, so a client cannot set what the server freezes", async (field) => {
      const { handlers, repo } = withApplication();
      const response = await handlers.accept(post(acceptPath(APP_B), { [field]: "x" }), APP_B);
      expect(response.status).toBe(422);
      expect(repo.deals.size).toBe(0);
    });

    it("rejects a body that is not JSON or not sent as JSON", async () => {
      const { handlers } = withApplication();
      expect((await handlers.accept(post(acceptPath(APP_B), "{nope"), APP_B)).status).toBe(422);
      expect((await handlers.accept(post(acceptPath(APP_B), '{"promo_code":"ALEX20"}', { "content-type": "text/plain" }), APP_B)).status).toBe(422);
    });
  });
});

describe("POST /api/v1/applications/{id}/decline", () => {
  it("declines a submitted application and answers 200", async () => {
    const { handlers, repo } = withApplication();
    const response = await handlers.decline(post(declinePath(APP_B)), APP_B);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ application_id: APP_B, status: "declined" });
    expect(repo.applications.get(APP_B)).toMatchObject({ status: "declined", decidedAt: NOW });
  });

  it("writes one audit row, touches no slot and makes no deal", async () => {
    const { handlers, repo } = withApplication();
    await handlers.decline(post(declinePath(APP_B)), APP_B);
    expect(repo.audit).toHaveLength(1);
    expect(repo.audit[0]).toMatchObject({
      actorUserId: USER_A,
      action: "application.transition",
      entityType: "application",
      entityId: APP_B,
      before: { status: "submitted" },
      after: { status: "declined" },
    });
    expect(repo.offers.get(OFFER_ID)?.offer.slotsFilled).toBe(0);
    expect(repo.deals.size).toBe(0);
  });

  it("is idempotent: declining twice answers 200 and writes nothing the second time", async () => {
    const { handlers, repo } = withApplication();
    await handlers.decline(post(declinePath(APP_B)), APP_B);
    const again = await handlers.decline(post(declinePath(APP_B)), APP_B);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ application_id: APP_B, status: "declined" });
    expect(repo.audit).toHaveLength(1);
  });

  it("answers 409 for an application that is already accepted, and lists no further action", async () => {
    const { handlers, repo } = withApplication();
    await handlers.accept(post(acceptPath(APP_B)), APP_B);
    const response = await handlers.decline(post(declinePath(APP_B)), APP_B);
    expect(response.status).toBe(409);
    expect((await response.json()).error.details.allowed).toEqual([]);
    expect(repo.applications.get(APP_B)?.status).toBe("accepted");
  });

  it("answers 409 when the application was decided while this request was running", async () => {
    const { handlers, repo } = withApplication();
    const real = repo.declineApplication.bind(repo);
    repo.declineApplication = async (change) => {
      setStatus(repo, APP_B, "withdrawn");
      return real(change);
    };
    const response = await handlers.decline(post(declinePath(APP_B)), APP_B);
    expect(response.status).toBe(409);
    expect(repo.applications.get(APP_B)?.status).toBe("withdrawn");
    expect(repo.audit).toHaveLength(0);
  });

  describe("who may decline (PRD 10.10, cross-tenant)", () => {
    it("answers 401 when nobody is signed in", async () => {
      const { handlers, repo } = withApplication(null);
      expect((await handlers.decline(post(declinePath(APP_B)), APP_B)).status).toBe(401);
      expect(repo.applications.get(APP_B)?.status).toBe("submitted");
    });

    it("answers 403 to the applicant and 404 to everyone else", async () => {
      const applicant = withApplication(USER_B);
      expect((await applicant.handlers.decline(post(declinePath(APP_B)), APP_B)).status).toBe(403);
      expect(applicant.repo.applications.get(APP_B)?.status).toBe("submitted");

      for (const user of [USER_C, USER_D]) {
        const other = withApplication(user);
        expect((await other.handlers.decline(post(declinePath(APP_B)), APP_B)).status).toBe(404);
        expect(other.repo.applications.get(APP_B)?.status).toBe("submitted");
        expect(other.repo.audit).toHaveLength(0);
      }
    });

    it("answers 403 for another origin, before it looks at the session", async () => {
      const { handlers, state } = withApplication();
      const response = await handlers.decline(post(declinePath(APP_B), undefined, { origin: "https://evil.example.com" }), APP_B);
      expect(response.status).toBe(403);
      expect(state.userLookups).toBe(0);
    });

    it("answers 404 for an unknown application and for an id that is not a UUID", async () => {
      const { handlers } = withApplication();
      const unknown = "99999999-9999-4999-8999-999999999999";
      expect((await handlers.decline(post(declinePath(unknown)), unknown)).status).toBe(404);
      expect((await handlers.decline(post(declinePath("x")), "x")).status).toBe(404);
    });
  });

  it("takes no body: anything sent is refused", async () => {
    const { handlers, repo } = withApplication();
    const response = await handlers.decline(post(declinePath(APP_B), { reason: "not a fit" }), APP_B);
    expect(response.status).toBe(422);
    expect(repo.applications.get(APP_B)?.status).toBe("submitted");
  });
});
