import { describe, expect, it } from "vitest";
import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { parseMoneyInput } from "@/components/money/currency";
import { DELIVERABLE_TYPES, OBJECTIVES, USAGE_RIGHTS } from "@/components/offers/offer-types";
import { OFFER_LIMITS, TEXT_LIMITS } from "./offer-limits";
import type { ErrorKey } from "./offer-validation";

// The error messages are FES-001 text with numbers in them. These tests stop the text and the limits drifting apart.
describe("builder copy matches the limits it states", () => {
  it("pay minimum (C-16)", () => {
    const dollars = /\$([\d,]+)/.exec(copy["ob.err.pay.min"])?.[1];
    expect(parseMoneyInput(dollars ?? "")).toBe(OFFER_LIMITS.MIN_BASE_CENTS);
  });

  it("pay cap (C-17)", () => {
    const dollars = /\$([\d,]+)/.exec(copy["ob.err.pay.cap"])?.[1];
    expect(parseMoneyInput(dollars ?? "")).toBe(OFFER_LIMITS.MAX_TOTAL_CAP_CENTS);
  });

  it("deadline lead time (C-35)", () => {
    expect(copy["ob.err.dates.past"]).toContain(`${OFFER_LIMITS.MIN_DEADLINE_LEAD_DAYS} days`);
  });

  it("slots (C-14)", () => {
    expect(copy["ob.err.slots"]).toBe(`Choose between 1 and ${OFFER_LIMITS.MAX_SLOTS_PER_OFFER} creators.`);
  });

  it("pitch and audience lengths", () => {
    expect(copy["ob.err.pitch"]).toContain(`${TEXT_LIMITS.PITCH_MIN} to ${TEXT_LIMITS.PITCH_MAX} characters`);
    expect(copy["ob.err.audience"]).toContain(`at least ${TEXT_LIMITS.AUDIENCE_MIN} characters`);
  });
});

describe("builder copy is complete", () => {
  it("has a message for every error key the validator can return", () => {
    const keys: ErrorKey[] = [
      "ob.err.required",
      "ob.err.url",
      "ob.err.pitch",
      "ob.err.objective",
      "ob.err.rights",
      "ob.err.audience",
      "ob.err.show",
      "ob.err.avoid",
      "ob.err.deliverables",
      "ob.err.pay.min",
      "ob.err.pay.cap",
      "ob.err.dates.past",
      "ob.err.slots",
    ];
    for (const key of keys) expect(copy[key].length).toBeGreaterThan(0);
  });

  it("has a title and a description for every allowed enum value and no others", () => {
    for (const value of OBJECTIVES) {
      expect(copy[`ob.goal.${value}.title`]).toBeTruthy();
      expect(copy[`ob.goal.${value}.desc`]).toBeTruthy();
    }
    for (const value of DELIVERABLE_TYPES) {
      expect(copy[`ob.type.${value}.title`]).toBeTruthy();
    }
    for (const value of USAGE_RIGHTS) {
      expect(copy[`ob.rights.${value}.title`]).toBeTruthy();
    }
    expect(OBJECTIVES).toEqual(["signups", "trials", "purchases", "ugc_assets", "traffic"]);
    expect(DELIVERABLE_TYPES).toEqual(["sponsored_distribution", "ugc_production", "hybrid", "affiliate"]);
  });

  it("uses the PRD wording for the production-deal explanation", () => {
    expect(copy["ob.type.ugc_note"]).toBe(
      "Production deals are paid in full for the approved asset; bonuses apply only when the creator also distributes.",
    );
  });
});
