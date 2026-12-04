import type { DealRow } from "../deal-types";

// PRD section 10.5.1. These are the only offer states.
export const FOUNDER_OFFER_STATUSES = ["draft", "pending_payment", "live", "paused", "filled", "expired", "closed"] as const;
export type FounderOfferStatus = (typeof FOUNDER_OFFER_STATUSES)[number];

export type FounderOfferRow = {
  title: string;
  status: FounderOfferStatus;
  payCents: number;
  slotsTotal: number;
  slotsLeft: number;
  listingEndsOn?: string; // YYYY-MM-DD
  href: string;
};

export type FounderData = {
  offers: readonly FounderOfferRow[];
  rows: readonly DealRow[];
};
