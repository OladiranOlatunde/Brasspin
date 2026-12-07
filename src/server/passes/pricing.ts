import {
  CAMPAIGN_PASS_MAX_DEALS,
  CAMPAIGN_PASS_PRICE_CENTS,
  FOUNDING_ANNUAL_MAX_DEALS,
  FOUNDING_ANNUAL_MONTHS,
  FOUNDING_ANNUAL_PRICE_CENTS,
  FOUNDING_ANNUAL_SEATS,
} from "@/config/constants";
import { addCents, divideCentsCeil, divideCentsFloor, multiplyCents } from "@/lib/money";
import type { PassKind } from "@/server/domain/enums";

// Prices and per-deal maths of the two passes (ADR-035 section 2.3). Pure. Every number comes from
// src/config/constants.ts; none is typed here. Per-deal figures round UP to the next cent.

export type PassConfig = {
  campaignPriceCents: number;
  campaignMaxDeals: number;
  annualPriceCents: number;
  annualSeats: number;
  annualMonths: number;
  annualMaxDeals: number;
};

export const PASS_CONFIG: PassConfig = {
  campaignPriceCents: CAMPAIGN_PASS_PRICE_CENTS,
  campaignMaxDeals: CAMPAIGN_PASS_MAX_DEALS,
  annualPriceCents: FOUNDING_ANNUAL_PRICE_CENTS,
  annualSeats: FOUNDING_ANNUAL_SEATS,
  annualMonths: FOUNDING_ANNUAL_MONTHS,
  annualMaxDeals: FOUNDING_ANNUAL_MAX_DEALS,
};

export const priceOf = (kind: PassKind, config: PassConfig = PASS_CONFIG): number =>
  kind === "campaign" ? config.campaignPriceCents : config.annualPriceCents;

// Launches after which the annual pass is the cheaper choice (the same number the paywall shows).
export const breakEvenLaunches = (config: PassConfig = PASS_CONFIG): number =>
  divideCentsCeil(config.annualPriceCents, config.campaignPriceCents);

// Deals at which the annual pass costs less per deal than a fully used Campaign Pass.
export const breakEvenDeals = (config: PassConfig = PASS_CONFIG): number =>
  addCents(divideCentsFloor(multiplyCents(config.annualPriceCents, config.campaignMaxDeals), config.campaignPriceCents), 1);

// The four rules of ADR-035 section 2.3 that keep neither pass worse than the other. Returns the
// rules that fail; empty means the configuration is valid. A test fails the build on a non-empty list.
export function configProblems(config: PassConfig = PASS_CONFIG): string[] {
  const problems: string[] = [];
  const values = Object.values(config);
  if (!values.every((value) => Number.isSafeInteger(value) && value > 0)) problems.push("every value must be a positive whole number");
  if (problems.length > 0) return problems;
  if (config.campaignPriceCents >= config.annualPriceCents) problems.push("the Campaign Pass must cost less than the Founding Annual Pass");
  const launches = breakEvenLaunches(config);
  if (launches < 2 || launches > 12) problems.push("the annual pass must break even between 2 and 12 launches");
  if (breakEvenDeals(config) > config.campaignMaxDeals * 12) problems.push("the annual pass must beat a full Campaign Pass within a full launch every month");
  return problems;
}

export type PassOption = {
  kind: PassKind;
  price_cents: number;
  // Campaign: the deal limit. Annual: null (unlimited).
  max_deals: number | null;
  // Annual: months of cover. Campaign: null.
  months: number | null;
  // Price per deal at the stated number of deals, rounded up. Campaign: at the full limit.
  per_deal_cents_at: { deals: number; cents: number }[];
  // Annual only; null when none are left.
  seats_left: number | null;
};

export function passOptions(seatsLeft: number, config: PassConfig = PASS_CONFIG): PassOption[] {
  const campaign: PassOption = {
    kind: "campaign",
    price_cents: config.campaignPriceCents,
    max_deals: config.campaignMaxDeals,
    months: null,
    per_deal_cents_at: [1, config.campaignMaxDeals].map((deals) => ({ deals, cents: divideCentsCeil(config.campaignPriceCents, deals) })),
    seats_left: null,
  };
  const annual: PassOption = {
    kind: "founding_annual",
    price_cents: config.annualPriceCents,
    max_deals: null,
    months: config.annualMonths,
    per_deal_cents_at: [config.campaignMaxDeals, breakEvenDeals(config)].map((deals) => ({ deals, cents: divideCentsCeil(config.annualPriceCents, deals) })),
    seats_left: seatsLeft,
  };
  // Both are always listed, neither marked as preferred. A sold-out annual pass says 0 seats left.
  return [campaign, annual];
}

// Add whole calendar months in UTC; a day that does not exist in the target month moves to its last day.
export function addMonthsUtc(from: Date, months: number): Date {
  const result = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, 1, from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds(), from.getUTCMilliseconds()));
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(from.getUTCDate(), lastDay));
  return result;
}
