import { describe, expect, it } from "vitest";
import { divideCentsCeil } from "@/lib/money";
import { addMonthsUtc, breakEvenDeals, breakEvenLaunches, configProblems, passOptions, PASS_CONFIG, priceOf, type PassConfig } from "@/server/passes/pricing";

describe("pass configuration (ADR-035 section 2.3)", () => {
  it("the shipped configuration passes every rule", () => {
    expect(configProblems()).toEqual([]);
  });

  it("matches the founder's numbers: $49, 5 deals, $199, 20 seats, 12 months", () => {
    expect(PASS_CONFIG).toEqual({ campaignPriceCents: 4900, campaignMaxDeals: 5, annualPriceCents: 19_900, annualSeats: 20, annualMonths: 12, annualMaxDeals: 20 });
  });

  it("break-even is 5 launches and 21 deals today", () => {
    expect(breakEvenLaunches()).toBe(5);
    expect(breakEvenDeals()).toBe(21);
  });

  const bad = (change: Partial<PassConfig>) => configProblems({ ...PASS_CONFIG, ...change });
  it("fails the build when a price change makes one pass worse", () => {
    expect(bad({ campaignPriceCents: 19_900 })).not.toEqual([]);
    expect(bad({ annualPriceCents: 4900 })).not.toEqual([]);
    expect(bad({ annualPriceCents: 4900 * 13 })).not.toEqual([]); // breaks even above 12 launches
    expect(bad({ campaignMaxDeals: 0 })).not.toEqual([]);
    expect(bad({ annualSeats: 20.5 })).not.toEqual([]);
  });
});

describe("per-deal maths rounds up", () => {
  it("matches the ADR table for the Campaign Pass", () => {
    expect([1, 2, 3, 4, 5].map((deals) => divideCentsCeil(4900, deals))).toEqual([4900, 2450, 1634, 1225, 980]);
  });
  it("matches the ADR table for the Founding Annual Pass", () => {
    expect([5, 10, 20, 21, 40].map((deals) => divideCentsCeil(19_900, deals))).toEqual([3980, 1990, 995, 948, 498]);
  });
  it("refuses a zero or fractional count", () => {
    expect(() => divideCentsCeil(100, 0)).toThrow(RangeError);
    expect(() => divideCentsCeil(100, 1.5)).toThrow(RangeError);
  });
});

describe("options", () => {
  it("lists both products, in a fixed order, with the real seat count", () => {
    const options = passOptions(7);
    expect(options.map((option) => option.kind)).toEqual(["campaign", "founding_annual"]);
    expect(options[1]?.seats_left).toBe(7);
    expect(options[0]?.price_cents).toBe(priceOf("campaign"));
    expect(options[0]?.per_deal_cents_at).toEqual([{ deals: 1, cents: 4900 }, { deals: 5, cents: 980 }]);
  });
});

describe("addMonthsUtc", () => {
  it("adds 12 months", () => {
    expect(addMonthsUtc(new Date("2026-12-04T10:00:00Z"), 12).toISOString()).toBe("2027-12-04T10:00:00.000Z");
  });
  it("clamps 29 February to the last day", () => {
    expect(addMonthsUtc(new Date("2028-02-29T00:00:00Z"), 12).toISOString()).toBe("2029-02-28T00:00:00.000Z");
  });
});
