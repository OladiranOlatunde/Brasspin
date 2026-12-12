import { describe, expect, it } from "vitest";
import { DELIVERABLE_TYPES, OBJECTIVES, USAGE_RIGHTS } from "./offer-types";
import { findMockOffer, MOCK_OFFERS } from "./mock-offers";
import { OFFER_LIMITS, TEXT_LIMITS } from "@/components/flows/offer-builder/offer-limits";
import { validateOffer } from "@/components/flows/offer-builder/offer-validation";
import type { OfferDraft } from "@/components/flows/offer-builder/offer-draft";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

describe("sample offers", () => {
  it("have unique slugs that are url-safe", () => {
    const slugs = MOCK_OFFERS.map(({ offer }) => offer.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9][a-z0-9-]{2,39}$/);
  });

  it.each(MOCK_OFFERS.map((item) => [item.offer.slug, item] as const))("%s is a well-formed offer", (_slug, { offer, publishedAt }) => {
    expect(publishedAt).toMatch(ISO_DAY);
    expect(OBJECTIVES).toContain(offer.objective);
    expect(DELIVERABLE_TYPES).toContain(offer.deliverableType);
    expect(USAGE_RIGHTS).toContain(offer.usageRights);
    expect(Number.isInteger(offer.payCents)).toBe(true);
    expect(offer.payCents).toBeGreaterThanOrEqual(OFFER_LIMITS.MIN_BASE_CENTS);
    expect(offer.payCents).toBeLessThanOrEqual(OFFER_LIMITS.MAX_TOTAL_CAP_CENTS);
    expect(offer.slotsTotal).toBeGreaterThanOrEqual(1);
    expect(offer.slotsTotal).toBeLessThanOrEqual(OFFER_LIMITS.MAX_SLOTS_PER_OFFER);
    expect(offer.slotsLeft).toBeGreaterThanOrEqual(0);
    expect(offer.slotsLeft).toBeLessThanOrEqual(offer.slotsTotal);
    expect(offer.paymentDays).toBe(OFFER_LIMITS.DEFAULT_PAYMENT_DAYS);
    expect(offer.pitch.length).toBeGreaterThanOrEqual(TEXT_LIMITS.PITCH_MIN);
    expect(offer.pitch.length).toBeLessThanOrEqual(TEXT_LIMITS.PITCH_MAX);
    for (const row of offer.deliverables) expect(row.dueDate).toMatch(ISO_DAY);
  });

  it("agree with their status: full means no slots left, live means some", () => {
    for (const { offer } of MOCK_OFFERS) {
      if (offer.status === "full") expect(offer.slotsLeft).toBe(0);
      if (offer.status === "live") expect(offer.slotsLeft).toBeGreaterThan(0);
    }
  });

  it("pass the same validator as the builder, so a sample can never show a rule the builder rejects", () => {
    for (const { offer } of MOCK_OFFERS) {
      const draft: OfferDraft = {
        productUrl: "https://example.com",
        pitch: offer.pitch,
        objective: offer.objective,
        deliverableType: offer.deliverableType,
        flatPayCents: offer.payCents,
        slots: offer.slotsTotal,
        deliverables: offer.deliverables.map((row, index) => {
          if (row.dueDate === undefined) throw new Error(`Mock offer ${offer.slug} is missing a due date.`);
          return { id: String(index), format: row.format, quantity: row.quantity, dueDate: row.dueDate };
        }),
        usageRights: offer.usageRights,
        audienceProblem: offer.audienceProblem,
        mustShow: offer.mustShow,
        mustAvoid: offer.mustAvoid,
      };
      expect(validateOffer(draft, "2026-11-01"), offer.slug).toEqual({});
    }
  });

  it("covers every status the pages must handle", () => {
    expect(new Set(MOCK_OFFERS.map(({ offer }) => offer.status))).toEqual(new Set(["live", "full", "ended"]));
  });

  it("holds at least three live offers so the hero range can show", () => {
    expect(MOCK_OFFERS.filter(({ offer }) => offer.status === "live").length).toBeGreaterThanOrEqual(3);
  });

  it("finds an offer by slug and returns nothing for an unknown one", () => {
    expect(findMockOffer("quillstack-editor-demo")?.offer.status).toBe("full");
    expect(findMockOffer("nope")).toBeUndefined();
    expect(findMockOffer("")).toBeUndefined();
  });
});
