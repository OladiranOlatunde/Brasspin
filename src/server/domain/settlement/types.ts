import type { BONUS_LADDERS, METRIC_VERIFICATIONS, POST_PLATFORMS } from "@/server/domain/enums";
import type { Terms } from "@/server/domain/terms";

// Types of the settlement engine (PRD Appendix E). Terms is the validated terms type shared with
// the offer builder and the publish guard, so there is one definition of what a deal's terms are.
// Money is integer cents (USD only in V1).

export type Cents = number;
export type Verification = (typeof METRIC_VERIFICATIONS)[number];
export type Platform = (typeof POST_PLATFORMS)[number];

export type { Terms };

export interface PostMetric {
  platform: Platform;
  views: number;
  verification: Verification;
}

export interface DeliverableMetrics {
  deliverableId: string;
  approved: boolean; // delivered, posted and accepted by the founder
  posts: PostMetric[]; // cross-posts of the SAME deliverable
}

export interface Metrics {
  deliverables: DeliverableMetrics[];
  conversions: { verified: number; creatorReported: number };
  // Customers and revenue arrive already restricted to verified or founder-signed data (IR-21).
  // The engine has no creator-reported variant of them.
  paidCustomers?: number; // qualified paid customers after the refund-hold window (default 0)
  netRevenueCents?: Cents; // attributable net revenue after refunds and chargebacks (default 0)
}

export interface Decision {
  acceptCreatorReported: boolean; // founder's recorded decision at review
}

export type LineCode =
  | "BASE"
  | "VIEW_BONUS"
  | "CONVERSION_BONUS"
  | "CUSTOMER_BONUS"
  | "REVENUE_BONUS"
  | "BONUS_CAP_ADJUSTMENT"
  | "TOTAL_CAP_ADJUSTMENT";

export interface Line {
  code: LineCode;
  label: string;
  cents: Cents;
}

// What the math produces. The statement adds the inputs hash on top (see computeSettlement).
export interface Breakdown {
  lines: Line[];
  baseCents: Cents;
  bonusCents: Cents;
  totalCents: Cents;
  excludedCreatorReportedWouldAddCents: Cents; // shown to the founder, NOT paid
}

export interface Settlement extends Breakdown {
  inputsHash: string; // sha256 of canonical inputs, stored with the statement
}

export interface LadderProgress {
  ladder: (typeof BONUS_LADDERS)[number];
  current: number; // best value reached (best deliverable's views, customers, or revenue cents)
  reachedTierIndex: number; // -1 when no tier reached yet
  reachedAmountCents: Cents;
  nextThreshold: number | null; // null when the top tier is reached
  remainingToNext: number | null;
  nextAmountCents: Cents | null;
}
