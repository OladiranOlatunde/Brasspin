import { divideCentsRounded } from "@/lib/money";
import type { PassConfig } from "@/server/passes/pricing";

// What the pricing page shows for each pass, as plain numbers in integer cents. Pure: the page formats it.
// Per-deal figures are illustrations rounded half up (founder ruling), never a payable total.
export type PricingModel = {
  campaign: { priceCents: number; maxDeals: number; oneDealCents: number; fullCents: number };
  annual: { priceCents: number; months: number; maxDeals: number; seats: number; fewDeals: number; fewCents: number; manyDeals: number; manyCents: number };
};

// The annual illustrations use the Campaign Pass's deal limit and the annual cap, so every number comes from config.
export function pricingModel(config: PassConfig): PricingModel {
  const fewDeals = config.campaignMaxDeals;
  const manyDeals = config.annualMaxDeals;
  return {
    campaign: {
      priceCents: config.campaignPriceCents,
      maxDeals: config.campaignMaxDeals,
      oneDealCents: config.campaignPriceCents,
      fullCents: divideCentsRounded(config.campaignPriceCents, config.campaignMaxDeals),
    },
    annual: {
      priceCents: config.annualPriceCents,
      months: config.annualMonths,
      maxDeals: config.annualMaxDeals,
      seats: config.annualSeats,
      fewDeals,
      fewCents: divideCentsRounded(config.annualPriceCents, fewDeals),
      manyDeals,
      manyCents: divideCentsRounded(config.annualPriceCents, manyDeals),
    },
  };
}
