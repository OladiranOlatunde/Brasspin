import { describe, expect, it } from "vitest";
import { PASS_CONFIG } from "@/server/passes/pricing";
import { pricingModel } from "./pricing-model";

describe("pricingModel", () => {
  it("takes every figure from the pass config, in integer cents, rounded half up", () => {
    const model = pricingModel(PASS_CONFIG);
    expect(model.campaign).toEqual({ priceCents: 4900, maxDeals: 5, oneDealCents: 4900, fullCents: 980 });
    expect(model.annual).toMatchObject({ priceCents: 19_900, months: 12, maxDeals: 30, seats: 20, fewDeals: 5, fewCents: 3980, manyDeals: 30, manyCents: 663 });
  });

  it("follows a config change and keeps whole cents", () => {
    const model = pricingModel({ ...PASS_CONFIG, annualPriceCents: 20_000, annualMaxDeals: 40 });
    expect(model.annual).toMatchObject({ priceCents: 20_000, manyDeals: 40, manyCents: 500 });
    for (const cents of [model.campaign.fullCents, model.annual.fewCents, model.annual.manyCents]) expect(Number.isInteger(cents)).toBe(true);
  });

  it("rounds half up, not up: three deals on $49.00 is $16.33", () => {
    expect(pricingModel({ ...PASS_CONFIG, campaignMaxDeals: 3 }).campaign.fullCents).toBe(1633);
  });
});
