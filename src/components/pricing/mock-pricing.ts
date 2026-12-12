import { FOUNDING_ANNUAL_SEATS, FOUNDING_ANNUAL_MAX_DEALS } from "@/config/constants";
import { passOptions } from "@/server/passes/pricing";
import { viewFor } from "./pricing-model";
import type { PricingView } from "./pricing-types";

// Review aid: /pricing in every state on sample data. The prices and seat total are the real configuration; the seller
// and refund address are samples and say so. Nothing here is a real seller, refund policy or purchase.
const SAMPLE_POLICY = { sellerName: "Sample seller (not a real seller)", refundHref: "/pricing" };
const base = { annualMaxDeals: FOUNDING_ANNUAL_MAX_DEALS, founderSeats: FOUNDING_ANNUAL_SEATS };

export const MOCK_PRICING_STATES = [
  "pilot",
  "ready",
  "annual-sold-out",
  "owned",
  "loading",
  "unknown",
  "error",
  "denied",
] as const;
export type MockPricingState = (typeof MOCK_PRICING_STATES)[number];

export function findMockPricing(state: string): PricingView | null {
  switch (state) {
    case "pilot":
      return viewFor({ options: passOptions(FOUNDING_ANNUAL_SEATS), policy: null, ...base });
    case "ready":
      return viewFor({ options: passOptions(FOUNDING_ANNUAL_SEATS), policy: SAMPLE_POLICY, ...base });
    case "annual-sold-out":
      return viewFor({ options: passOptions(0), policy: SAMPLE_POLICY, ...base });
    case "owned":
      return { state: "owned", passName: "Campaign Pass", remaining: "You can add up to 3 more deals.", options: passOptions(FOUNDING_ANNUAL_SEATS), ...base };
    case "loading":
      return { state: "loading" };
    case "unknown":
      return { state: "availability_unknown" };
    case "error":
      return { state: "error" };
    case "denied":
      return { state: "denied" };
    default:
      return null;
  }
}
