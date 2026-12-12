import { describe, expect, it } from "vitest";
import { CAMPAIGN_PASS_MAX_DEALS, CAMPAIGN_PASS_PRICE_CENTS, FOUNDING_ANNUAL_PRICE_CENTS, FOUNDING_ANNUAL_SEATS } from "@/config/constants";
import { passOptions } from "@/server/passes/pricing";
import { cardFacts, canContinue, isSafeCheckoutUrl, pricingView, viewFor } from "./pricing-model";

const options = passOptions(FOUNDING_ANNUAL_SEATS);
const policy = { sellerName: "Sample seller", refundHref: "/refunds" };

describe("cardFacts: every figure comes from the server options", () => {
  it("Campaign: price, deal limit and per-deal figures are the option's own", () => {
    const facts = cardFacts(options[0]!);
    expect(facts.priceCents).toBe(CAMPAIGN_PASS_PRICE_CENTS);
    expect(facts.maxDeals).toBe(CAMPAIGN_PASS_MAX_DEALS);
    expect(facts.perDeal).toEqual(options[0]!.per_deal_cents_at);
  });

  it("Annual: price and months are the option's own and the seat count is shown only when known", () => {
    expect(cardFacts(options[1]!).priceCents).toBe(FOUNDING_ANNUAL_PRICE_CENTS);
    expect(cardFacts(options[1]!).seatsLeft).toBe(FOUNDING_ANNUAL_SEATS);
    expect(cardFacts({ ...options[1]!, seats_left: null }).seatsLeft).toBeNull();
  });
});

describe("viewFor", () => {
  it("while a policy is missing, purchases are not open, whatever else is true", () => {
    expect(viewFor({ options, policy: null, annualMaxDeals: 10, founderSeats: FOUNDING_ANNUAL_SEATS }).state).toBe("pilot");
  });

  it("with a policy, it is ready; with no annual seats left, it is annual_sold_out", () => {
    expect(viewFor({ options, policy, annualMaxDeals: 10, founderSeats: FOUNDING_ANNUAL_SEATS }).state).toBe("ready");
    expect(viewFor({ options: passOptions(0), policy, annualMaxDeals: 10, founderSeats: FOUNDING_ANNUAL_SEATS }).state).toBe("annual_sold_out");
  });
});

describe("canContinue", () => {
  it("needs a selection, and never lets a sold-out annual pass through", () => {
    expect(canContinue(null, "ready")).toBe(false);
    expect(canContinue("campaign", "ready")).toBe(true);
    expect(canContinue("founding_annual", "annual_sold_out")).toBe(false);
    expect(canContinue("campaign", "annual_sold_out")).toBe(true);
    expect(canContinue("campaign", "pilot")).toBe(false);
  });
});

describe("isSafeCheckoutUrl", () => {
  it("accepts only https", () => {
    expect(isSafeCheckoutUrl("https://checkout.example.com/s/1")).toBe(true);
    for (const bad of ["http://x.com", "javascript:alert(1)", "//x.com", "/relative", "", "data:text/html,x"]) expect(isSafeCheckoutUrl(bad)).toBe(false);
  });
});

describe("pricingView: the one place /pricing picks its state", () => {
  const seats = { total: FOUNDING_ANNUAL_SEATS, left: 17 };

  it("closed gate: the pilot page, with the seat count when the server gave one and without it when not", () => {
    const withSeats = pricingView({ gate: null, seats, active: null });
    expect(withSeats.state).toBe("pilot");
    expect(withSeats.state === "pilot" && withSeats.options[1]!.seats_left).toBe(17);
    const without = pricingView({ gate: null, seats: null, active: null });
    expect(without.state === "pilot" && without.options[1]!.seats_left).toBeNull();
  });

  it("open gate: ready with seats, sold out at zero, and 'availability unknown' with no seat answer", () => {
    expect(pricingView({ gate: policy, seats, active: null }).state).toBe("ready");
    expect(pricingView({ gate: policy, seats: { total: 20, left: 0 }, active: null }).state).toBe("annual_sold_out");
    expect(pricingView({ gate: policy, seats: null, active: null }).state).toBe("availability_unknown");
  });

  it("an active pass wins over everything, even a closed gate, and names what it covers", () => {
    const campaign = pricingView({ gate: policy, seats, active: { kind: "campaign", dealLimit: 5, endsOn: null } });
    expect(campaign).toMatchObject({ state: "owned", passName: "Campaign Pass", remaining: "It covers up to 5 deals." });
    const annual = pricingView({ gate: null, seats, active: { kind: "founding_annual", dealLimit: 10, endsOn: "2027-12-07" } });
    expect(annual).toMatchObject({ state: "owned", passName: "Founding Annual Pass", remaining: "It runs until Tue 7 Dec 2027." });
  });
});

describe("pricing copy promises nothing beyond the sold pass", () => {
  it("has no second-year price, renewal, unlimited, timer or comp-pass wording", async () => {
    const { PRICING_COPY } = await import("@/components/copy/pricing");
    for (const text of Object.values(PRICING_COPY)) {
      expect(text).not.toMatch(/renew|second year|next year|unlimited|countdown|hurry|ends in|comp(limentary)? pass|free pass/i);
    }
  });
});
