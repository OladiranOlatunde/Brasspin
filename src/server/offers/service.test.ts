import { describe, expect, it } from "vitest";
import { createOfferSchema } from "@/server/domain/offer-input";
import {
  FakeOfferRepository,
  STARTUP_A,
  STARTUP_B,
  USER_A,
  USER_B,
  makeOfferRow,
  makeStartup,
} from "@/server/offers/fake-repository.test-utils";
import { fakePasses } from "@/server/offers/fake-passes.test-utils";
import { validCreateBody } from "@/server/offers/fixtures.test-utils";
import { decodeCursor, encodeCursor } from "@/server/offers/cursor";
import { allowedActions, createOfferService } from "@/server/offers/service";
import type { OfferRow } from "@/server/offers/repository";

const NOW = new Date("2026-12-02T12:00:00.000Z");
const OFFER_ID = "33333333-3333-4333-8333-333333333333";

function setup(boardEnabled?: () => boolean) {
  const repo = new FakeOfferRepository();
  repo.addStartup(makeStartup());
  let counter = 0;
  const suffixes = ["aaaa", "bbbb", "cccc", "dddd", "eeee", "ffff", "gggg"];
  const { passes, state: passState } = fakePasses(repo);
  const service = createOfferService({
    repo,
    passes,
    now: () => NOW,
    newId: () => `44444444-4444-4444-8444-${String(++counter).padStart(12, "0")}`,
    randomSuffix: () => suffixes[(counter + 100) % suffixes.length] ?? "zzzz",
    boardEnabled,
  });
  return { repo, service, passState };
}

const input = (change: Record<string, unknown> = {}) => createOfferSchema.parse({ ...validCreateBody(), ...change });
const draft = (overrides: Partial<OfferRow> = {}) => makeOfferRow({ id: OFFER_ID, ...overrides });

describe("createOffer", () => {
  it("creates a draft owned by the caller's startup and returns the PRD response", async () => {
    const { repo, service } = setup();
    const result = await service.createOffer(USER_A, input(), "req_1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.status).toBe("draft");
    expect(result.value.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.value.slug).toMatch(/^make-5-short-videos-showing-how-acme-[a-z0-9-]+-[a-z2-9]{4}$/);
    expect(result.value.summary).toBe(
      "You'll pay $500.00 for 5 deliverables. Up to $500.00 more in performance bonuses. The most you can pay is $1,000.00.",
    );

    const stored = repo.offers.get(result.value.id);
    expect(stored).toMatchObject({
      startupId: STARTUP_A,
      status: "draft",
      slotsFilled: 0,
      isFoundingListing: false,
      listingStartsAt: null,
      listingEndsAt: null,
      objective: "signups",
      platforms: ["youtube", "tiktok"],
    });
    expect(stored?.createdAt).toEqual(NOW);
  });

  it("stores money exactly as integer cents", async () => {
    const { repo, service } = setup();
    const result = await service.createOffer(USER_A, input(), "req_1");
    if (!result.ok) throw new Error("expected success");
    const terms = repo.offers.get(result.value.id)?.terms as { baseCents: number; totalCapCents: number };
    expect(terms.baseCents).toBe(50000);
    expect(terms.totalCapCents).toBe(100000);
    expect(Number.isInteger(terms.baseCents)).toBe(true);
  });

  it("writes one audit row for the creation", async () => {
    const { repo, service } = setup();
    const result = await service.createOffer(USER_A, input(), "req_abc");
    if (!result.ok) throw new Error("expected success");
    expect(repo.audit).toHaveLength(1);
    expect(repo.audit[0]).toMatchObject({
      actorUserId: USER_A,
      action: "offer.create",
      entityType: "offer",
      entityId: result.value.id,
      before: null,
      after: { status: "draft", slug: result.value.slug },
      requestId: "req_abc",
    });
  });

  it("accepts deliverable_schedule but does not store it, because there is no column for it", async () => {
    const { repo, service } = setup();
    const result = await service.createOffer(USER_A, input(), "req_1");
    if (!result.ok) throw new Error("expected success");
    expect(JSON.stringify(repo.offers.get(result.value.id))).not.toContain("due_at");
    expect(JSON.stringify(result.value)).not.toContain("due_at");
  });

  it("needs a startup first, and says which action to take", async () => {
    const { repo, service } = setup();
    const result = await service.createOffer(USER_B, input(), "req_1");
    expect(result).toMatchObject({ ok: false, code: "state_conflict", details: { allowed: ["PUT /startups/me"] } });
    expect(repo.offers.size).toBe(0);
    expect(repo.audit).toHaveLength(0);
  });

  it("puts the offer under the caller's own startup, never another user's", async () => {
    const { repo, service } = setup();
    repo.addStartup(makeStartup({ id: STARTUP_B, ownerUserId: USER_B, slug: "other" }));
    const result = await service.createOffer(USER_B, input(), "req_1");
    if (!result.ok) throw new Error("expected success");
    expect(repo.offers.get(result.value.id)?.startupId).toBe(STARTUP_B);
  });

  it("applies the PRD terms rules and stores nothing when they fail", async () => {
    const { repo, service } = setup();
    const lowBase = input({ terms: { ...(validCreateBody().terms as object), baseCents: 2000 } });
    const result = await service.createOffer(USER_A, lowBase, "req_1");
    expect(result).toMatchObject({ ok: false, code: "validation_error" });
    if (result.ok) return;
    expect(result.details).toContainEqual({
      field: "terms.baseCents",
      rule: "min",
      message: "Base pay must be at least $25.00.",
    });
    expect(repo.offers.size).toBe(0);
    expect(repo.audit).toHaveLength(0);
  });

  it("refuses performance ladders on a UGC production offer (D-34)", async () => {
    const { service } = setup();
    const result = await service.createOffer(USER_A, input({ deliverable_type: "ugc_production" }), "req_1");
    expect(result).toMatchObject({ ok: false, code: "validation_error" });
    if (!result.ok) expect(result.details).toContainEqual(expect.objectContaining({ rule: "ugc_no_ladders" }));
  });

  it("retries a slug collision with a new suffix", async () => {
    const { repo, service } = setup();
    repo.slugCollisions = 2;
    const result = await service.createOffer(USER_A, input(), "req_1");
    expect(result.ok).toBe(true);
    expect(repo.offers.size).toBe(1);
  });

  it("gives up with a clear error after repeated slug collisions, storing nothing", async () => {
    const { repo, service } = setup();
    repo.slugCollisions = 99;
    const result = await service.createOffer(USER_A, input(), "req_1");
    expect(result).toMatchObject({ ok: false, code: "internal_error" });
    expect(repo.offers.size).toBe(0);
  });

  it("lets two offers share a title: their slugs differ", async () => {
    const { service } = setup();
    const first = await service.createOffer(USER_A, input(), "req_1");
    const second = await service.createOffer(USER_A, input(), "req_2");
    if (!first.ok || !second.ok) throw new Error("expected success");
    expect(first.value.slug).not.toBe(second.value.slug);
  });
});

describe("readOffer with the board off (BOARD_ENABLED)", () => {
  it("a visitor and another signed-in user get 404 for a live offer; the owner still reads it", async () => {
    const { repo, service } = setup(() => false);
    repo.addOffer(draft({ status: "live" }));
    expect(await service.readOffer(null, "make-videos-abcd")).toMatchObject({ ok: false, code: "not_found" });
    expect(await service.readOffer(USER_B, "make-videos-abcd")).toMatchObject({ ok: false, code: "not_found" });
    const own = await service.readOffer(USER_A, "make-videos-abcd");
    expect(own.ok).toBe(true);
  });

  it("with the board on, a visitor reads a live offer as before", async () => {
    const { repo, service } = setup(() => true);
    repo.addOffer(draft({ status: "live" }));
    expect((await service.readOffer(null, "make-videos-abcd")).ok).toBe(true);
  });
});

describe("readOffer", () => {
  it("shows a live offer to a visitor, without the owner-only fields", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft({ status: "live", fitAnswers: { q1: "secret" }, commercialSource: "stripe", isFoundingListing: true }));
    const result = await service.readOffer(null, "make-videos-abcd");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const body = result.value as Record<string, unknown>;
    expect(body.slug).toBe("make-videos-abcd");
    expect((body.startup as { name: string }).name).toBe("Acme");
    for (const privateField of ["fit_answers", "commercial_source", "is_founding_listing", "extension_used", "publish_authority_ack_at"]) {
      expect(body, privateField).not.toHaveProperty(privateField);
    }
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("shows the owner their draft, with the owner-only fields", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft({ fitAnswers: { q1: "a" }, commercialSource: "server" }));
    const result = await service.readOffer(USER_A, "make-videos-abcd");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ status: "draft", commercial_source: "server", fit_answers: { q1: "a" } });
  });

  it("hides a draft from other users and from visitors as if it did not exist", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft());
    expect(await service.readOffer(USER_B, "make-videos-abcd")).toMatchObject({ ok: false, code: "not_found" });
    expect(await service.readOffer(null, "make-videos-abcd")).toMatchObject({ ok: false, code: "not_found" });
    expect(await service.readOffer(USER_B, "does-not-exist")).toMatchObject({ ok: false, code: "not_found" });
  });

  it("hides every non-live status from other users, as the PRD does not make them public", async () => {
    const { repo, service } = setup();
    for (const status of ["pending_payment", "paused", "filled", "expired", "closed"] as const) {
      repo.offers.clear();
      repo.addOffer(draft({ status }));
      expect(await service.readOffer(USER_B, "make-videos-abcd"), status).toMatchObject({ ok: false, code: "not_found" });
      const own = await service.readOffer(USER_A, "make-videos-abcd");
      expect(own.ok, `${status} for its owner`).toBe(true);
    }
  });

  it("gives another signed-in user the public view of a live offer, not the owner view", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft({ status: "live", fitAnswers: { q: "x" } }));
    const result = await service.readOffer(USER_B, "make-videos-abcd");
    if (!result.ok) throw new Error("expected success");
    expect(result.value).not.toHaveProperty("fit_answers");
  });

  it("returns timestamps as ISO 8601 UTC strings and money as integer cents", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft({ status: "live", listingStartsAt: NOW, listingEndsAt: new Date(NOW.getTime() + 86_400_000) }));
    const result = await service.readOffer(null, "make-videos-abcd");
    if (!result.ok) throw new Error("expected success");
    const body = result.value as unknown as { listing_starts_at: string; terms: { baseCents: number }; created_at: string };
    expect(body.listing_starts_at).toBe("2026-12-02T12:00:00.000Z");
    expect(body.created_at).toBe("2026-12-02T10:00:00.000Z");
    expect(body.terms.baseCents).toBe(50000);
  });
});

describe("listOffers", () => {
  const seed = (repo: FakeOfferRepository, count: number, change: (i: number) => Partial<OfferRow> = () => ({})) => {
    for (let i = 0; i < count; i += 1) {
      repo.addOffer(
        makeOfferRow({
          id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
          slug: `offer-${i + 1}`,
          status: "live",
          createdAt: new Date(NOW.getTime() - i * 60_000),
          ...change(i),
        }),
      );
    }
  };

  it("lists live offers only, newest first", async () => {
    const { repo, service } = setup();
    seed(repo, 3, (i) => ({ status: i === 1 ? "paused" : "live" }));
    repo.addOffer(makeOfferRow({ id: "99999999-9999-4999-8999-999999999999", slug: "a-draft", status: "draft" }));
    const result = await service.listOffers({}, null, 20);
    if (!result.ok) throw new Error("expected success");
    expect(result.value.items.map((o) => o.slug)).toEqual(["offer-1", "offer-3"]);
    expect(result.value.next_cursor).toBeNull();
  });

  it("pages with a cursor, with no offer skipped or repeated", async () => {
    const { repo, service } = setup();
    seed(repo, 5);
    const seen: string[] = [];
    let cursor = null;
    let pages = 0;
    for (;;) {
      const result = await service.listOffers({}, cursor, 2);
      if (!result.ok) throw new Error("expected success");
      seen.push(...result.value.items.map((o) => o.slug));
      pages += 1;
      if (result.value.next_cursor === null) break;
      cursor = decodeCursor(result.value.next_cursor);
      expect(cursor).not.toBeNull();
    }
    expect(pages).toBe(3);
    expect(seen).toEqual(["offer-1", "offer-2", "offer-3", "offer-4", "offer-5"]);
  });

  it("keeps a stable order for offers created in the same millisecond", async () => {
    const { repo, service } = setup();
    seed(repo, 4, () => ({ createdAt: NOW }));
    const seen: string[] = [];
    let cursor = null;
    for (let guard = 0; guard < 10; guard += 1) {
      const result = await service.listOffers({}, cursor, 3);
      if (!result.ok) throw new Error("expected success");
      seen.push(...result.value.items.map((o) => o.slug));
      if (result.value.next_cursor === null) break;
      cursor = decodeCursor(result.value.next_cursor);
    }
    expect(seen).toHaveLength(4);
    expect(new Set(seen).size).toBe(4);
  });

  it("gives a next_cursor only when there is more", async () => {
    const { repo, service } = setup();
    seed(repo, 2);
    const exact = await service.listOffers({}, null, 2);
    if (!exact.ok) throw new Error("expected success");
    expect(exact.value.items).toHaveLength(2);
    expect(exact.value.next_cursor).toBeNull();
    const less = await service.listOffers({}, null, 1);
    if (!less.ok) throw new Error("expected success");
    expect(less.value.next_cursor).toBe(encodeCursor({ createdAt: NOW, id: "00000000-0000-4000-8000-000000000001" }));
  });

  it("filters by platform, format, region, language and beginner-friendly", async () => {
    const { repo, service } = setup();
    seed(repo, 4, (i) => ({
      platforms: i === 0 ? ["tiktok"] : ["youtube"],
      contentFormats: i === 1 ? ["tutorial"] : [],
      targetRegions: i === 2 ? ["US"] : [],
      targetLanguages: i === 3 ? ["en"] : [],
      beginnerFriendly: i === 1,
    }));
    const slugs = async (filters: Parameters<typeof service.listOffers>[0]) => {
      const result = await service.listOffers(filters, null, 20);
      if (!result.ok) throw new Error("expected success");
      return result.value.items.map((o) => o.slug);
    };
    expect(await slugs({ platform: "tiktok" })).toEqual(["offer-1"]);
    expect(await slugs({ format: "tutorial" })).toEqual(["offer-2"]);
    expect(await slugs({ region: "US" })).toEqual(["offer-3"]);
    expect(await slugs({ language: "en" })).toEqual(["offer-4"]);
    expect(await slugs({ beginner: true })).toEqual(["offer-2"]);
    expect(await slugs({ beginner: false })).toHaveLength(4);
    expect(await slugs({ platform: "youtube", beginner: true })).toEqual(["offer-2"]);
  });

  it("returns the public view only: no owner-only fields for any offer", async () => {
    const { repo, service } = setup();
    seed(repo, 2, () => ({ fitAnswers: { secret: "x" }, commercialSource: "stripe" }));
    const result = await service.listOffers({}, null, 20);
    if (!result.ok) throw new Error("expected success");
    expect(JSON.stringify(result.value)).not.toContain("secret");
    expect(JSON.stringify(result.value)).not.toContain("commercial_source");
  });
});

describe("publishOffer", () => {
  it("publishes a draft as live under an active pass, with no listing clock and no free listing (ADR-035)", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft());
    const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
    expect(result).toEqual({ ok: true, value: { status: "live", founding_partner_number: null } });

    const stored = repo.offers.get(OFFER_ID);
    expect(stored?.status).toBe("live");
    expect(stored?.isFoundingListing).toBe(false);
    expect(stored?.listingStartsAt).toBeNull();
    expect(stored?.listingEndsAt).toBeNull();
    expect(repo.startups.get(STARTUP_A)?.foundingPartnerNumber).toBeNull();
  });

  it("answers payment_required with no pass, leaves the draft alone and writes no audit row", async () => {
    const { repo, service, passState } = setup();
    passState.entitled = false;
    repo.addOffer(draft());
    const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
    expect(result).toMatchObject({ ok: false, code: "payment_required", details: { reason: "no_pass" } });
    expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
    expect(repo.audit).toHaveLength(0);
  });

  it("refuses a draft whose required columns are still empty (R3), names them, and changes nothing", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft({ title: null, productUrl: null, deliverableType: null, slotsTotal: null }));
    const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
    expect(result).toMatchObject({ ok: false, code: "validation_error" });
    if (result.ok) return;
    expect((result.details as { field: string; rule: string }[]).map((d) => [d.field, d.rule])).toEqual([
      ["title", "required"],
      ["product_url", "required"],
      ["deliverable_type", "required"],
      ["slots_total", "required"],
    ]);
    expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
    expect(repo.audit).toHaveLength(0);
    expect(repo.startups.get(STARTUP_A)?.foundingPartnerNumber).toBeNull();
  });

  it("refuses a draft with no terms at all", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft({ terms: null }));
    expect(await service.publishOffer(USER_A, OFFER_ID, "req_9")).toMatchObject({ ok: false, code: "validation_error" });
    expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
  });

  it("writes an audit row describing the transition", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft());
    await service.publishOffer(USER_A, OFFER_ID, "req_9");
    expect(repo.audit).toHaveLength(1);
    expect(repo.audit[0]).toMatchObject({
      actorUserId: USER_A,
      action: "offer.transition",
      entityId: OFFER_ID,
      before: { status: "draft" },
      after: { status: "live", pass_id: null },
      requestId: "req_9",
    });
  });

  it("does not bind a pass or touch a startup on an offer that is not valid", async () => {
    const { repo, service } = setup();
    repo.addOffer(draft({ terms: { currency: "USD", deliverablesTotal: 5, baseCents: 100, totalCapCents: 100000, bonus: { capCents: 0 } } }));
    const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
    expect(result).toMatchObject({ ok: false, code: "validation_error" });
    expect(repo.startups.get(STARTUP_A)?.foundingPartnerNumber).toBeNull();
    expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
  });

  it("refuses stored terms that are not valid Terms at all", async () => {
    const { repo, service } = setup();
    // float-ok: deliberate fractional cents, proves the validator rejects non-integer money
    repo.addOffer(draft({ terms: { baseCents: 12.5 } }));
    expect(await service.publishOffer(USER_A, OFFER_ID, "req_9")).toMatchObject({ ok: false, code: "validation_error" });
  });

  describe("a metric with no verified source cannot be published (founder ruling 8 Dec 2026, OQ-S4)", () => {
    const withLadder = (key: "customers" | "revenue" | "views" | "conversions") => {
      const ladders = {
        customers: { customers: { tiers: [{ threshold: 5, amountCents: 5000 }] } },
        revenue: { revenue: { tiers: [{ threshold: 100000, amountCents: 5000 }] } },
        views: { views: { mode: "best_deliverable_only", minViewsGate: 0, tiers: [{ thresholdViews: 1000, amountCents: 5000 }] } },
        conversions: { conversions: { event: "signup", perConversionCents: 500, maxPaidConversions: 10 } },
      } as const;
      return { currency: "USD", deliverablesTotal: 5, baseCents: 50000, totalCapCents: 100000, bonus: { capCents: 50000, ...ladders[key] } };
    };

    for (const metric of ["customers", "revenue"] as const) {
      for (const commercialSource of [null, "stripe"]) {
        it(`refuses a ${metric} ladder (source ${commercialSource ?? "none"}) with a stable rule, and changes nothing`, async () => {
          const { repo, service } = setup();
          repo.addOffer(draft({ terms: withLadder(metric), commercialSource }));
          const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
          expect(result).toMatchObject({ ok: false, code: "validation_error" });
          if (!result.ok) {
            expect(result.details).toEqual(
              expect.arrayContaining([expect.objectContaining({ field: `terms.bonus.${metric}`, rule: "unverified_metric_source" })]),
            );
            expect(result.message).not.toMatch(/\$|\d/);
          }
          expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
          expect(repo.audit).toHaveLength(0);
        });
      }
    }

    it("names every blocked metric when both are present", async () => {
      const { repo, service } = setup();
      const terms = withLadder("customers");
      repo.addOffer(draft({ terms: { ...terms, bonus: { ...terms.bonus, ...withLadder("revenue").bonus } }, commercialSource: "stripe" }));
      const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
      if (result.ok) throw new Error("expected a refusal");
      expect((result.details as { field: string }[]).map((d) => d.field)).toEqual(["terms.bonus.customers", "terms.bonus.revenue"]);
    });

    it("publishes a views ladder (the platform measures views itself)", async () => {
      const { repo, service } = setup();
      repo.addOffer(draft({ terms: withLadder("views") }));
      expect(await service.publishOffer(USER_A, OFFER_ID, "req_9")).toMatchObject({ ok: true });
    });

    it("publishes a conversion ladder once the pixel is verified", async () => {
      const { repo, service } = setup();
      repo.addOffer(draft({ terms: withLadder("conversions") }));
      repo.verifiedPixels.add(STARTUP_A);
      expect(await service.publishOffer(USER_A, OFFER_ID, "req_9")).toMatchObject({ ok: true });
    });
  });

  describe("a conversion bonus needs a verified pixel (PRD 10.5.1 guard)", () => {
    const withConversions = {
      currency: "USD",
      deliverablesTotal: 5,
      baseCents: 50000,
      totalCapCents: 100000,
      bonus: { capCents: 50000, conversions: { event: "signup", perConversionCents: 500, maxPaidConversions: 100 } },
    };

    it("refuses without one, and changes nothing", async () => {
      const { repo, service } = setup();
      repo.addOffer(draft({ terms: withConversions }));
      const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
      expect(result).toMatchObject({ ok: false, code: "validation_error" });
      if (!result.ok) expect(result.details).toEqual([expect.objectContaining({ field: "pixel", rule: "not_verified" })]);
      expect(repo.startups.get(STARTUP_A)?.foundingPartnerNumber).toBeNull();
    });

    it("publishes once the pixel is verified", async () => {
      const { repo, service } = setup();
      repo.verifiedPixels.add(STARTUP_A);
      repo.addOffer(draft({ terms: withConversions }));
      expect(await service.publishOffer(USER_A, OFFER_ID, "req_9")).toMatchObject({ ok: true });
    });

    it("does not ask for a pixel when there is no conversion bonus", async () => {
      const { repo, service } = setup();
      repo.addOffer(draft());
      expect(await service.publishOffer(USER_A, OFFER_ID, "req_9")).toMatchObject({ ok: true });
    });
  });

  describe("who may publish (cross-tenant)", () => {
    it("answers 404 to another user for a draft they cannot see", async () => {
      const { repo, service } = setup();
      repo.addOffer(draft());
      expect(await service.publishOffer(USER_B, OFFER_ID, "req_9")).toMatchObject({ ok: false, code: "not_found" });
      expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
      expect(repo.audit).toHaveLength(0);
    });

    it("answers 403 to another user for a live offer they can see but do not own", async () => {
      const { repo, service } = setup();
      repo.addOffer(draft({ status: "live" }));
      expect(await service.publishOffer(USER_B, OFFER_ID, "req_9")).toMatchObject({ ok: false, code: "forbidden" });
    });

    it("answers 404 for an offer that does not exist", async () => {
      const { service } = setup();
      expect(await service.publishOffer(USER_A, "77777777-7777-4777-8777-777777777777", "req_9")).toMatchObject({
        ok: false,
        code: "not_found",
      });
    });
  });

  describe("only a draft can be published (offer state machine)", () => {
    it.each([
      ["live", ["pause", "close"]],
      ["paused", ["resume", "close"]],
      ["filled", ["close"]],
      ["pending_payment", []],
      ["expired", []],
      ["closed", []],
    ] as const)("answers 409 for %s and lists the actions that are valid", async (status, allowed) => {
      const { repo, service } = setup();
      repo.addOffer(draft({ status }));
      const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
      expect(result).toMatchObject({ ok: false, code: "state_conflict", details: { allowed } });
      expect(repo.audit).toHaveLength(0);
      expect(repo.startups.get(STARTUP_A)?.foundingPartnerNumber).toBeNull();
    });

    it("refuses a second publish of the same offer", async () => {
      const { repo, service } = setup();
      repo.addOffer(draft());
      expect(await service.publishOffer(USER_A, OFFER_ID, "r1")).toMatchObject({ ok: true });
      expect(await service.publishOffer(USER_A, OFFER_ID, "r2")).toMatchObject({
        ok: false,
        code: "state_conflict",
        details: { allowed: ["pause", "close"] },
      });
      expect(repo.audit).toHaveLength(1);
    });

    it("answers 409 when the offer changes between the check and the write", async () => {
      const { repo, service, passState } = setup();
      repo.addOffer(draft());
      passState.loseNextPublish = true;
      const result = await service.publishOffer(USER_A, OFFER_ID, "req_9");
      // The fake closed the offer meanwhile; a closed offer has no actions left.
      expect(result).toMatchObject({ ok: false, code: "state_conflict", details: { allowed: [] } });
      expect(repo.audit).toHaveLength(0);
    });
  });
});

describe("allowedActions", () => {
  it("lists only user actions, never the scheduler's or the webhook's", () => {
    expect(allowedActions("draft")).toEqual(["publish"]);
    expect(allowedActions("pending_payment")).toEqual([]);
    expect(allowedActions("live")).toEqual(["pause", "close"]);
    expect(allowedActions("expired")).toEqual([]);
  });
});
