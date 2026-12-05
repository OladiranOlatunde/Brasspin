import { z } from "zod";
import {
  MAX_DELIVERABLES_PER_DEAL,
  MAX_TOTAL_CAP_CENTS,
  MIN_BASE_CENTS,
} from "@/config/constants";
import { formatUsd, subtractCents } from "@/lib/money";

// The Terms type and validateTerms are ported from PRD Appendix E (the reference
// implementation the settlement engine runs against). Pure: no I/O, no clock.
// Money is integer cents everywhere; Zod rejects floats and unsafe integers.

const wholeNumber = z.int().nonnegative();

const viewTier = z.strictObject({
  thresholdViews: wholeNumber, // inclusive
  amountCents: wholeNumber, // absolute amount for reaching this tier; tiers do not add up
});

const milestoneTier = z.strictObject({
  threshold: wholeNumber, // paid customers, or net revenue in cents
  amountCents: wholeNumber,
});

export const termsSchema = z.strictObject({
  currency: z.literal("USD"),
  deliverablesTotal: z.int().min(1),
  baseCents: wholeNumber, // total base for all N deliverables
  totalCapCents: wholeNumber, // hard ceiling on base + bonus
  bonus: z.strictObject({
    capCents: wholeNumber, // hard ceiling on all bonuses combined
    views: z
      .strictObject({
        mode: z.enum(["best_deliverable_only", "per_deliverable"]),
        minViewsGate: wholeNumber,
        tiers: z.array(viewTier),
      })
      .optional(),
    conversions: z
      .strictObject({
        event: z.enum(["signup", "trial", "purchase"]),
        perConversionCents: wholeNumber,
        maxPaidConversions: z.int().min(1),
      })
      .optional(),
    // Commercial ladders: only verified or founder-signed data is ever counted (D-17).
    customers: z.strictObject({ tiers: z.array(milestoneTier) }).optional(),
    revenue: z.strictObject({ tiers: z.array(milestoneTier) }).optional(),
  }),
});

export type Terms = z.infer<typeof termsSchema>;

// Port of PRD Appendix E validateTerms: same checks, same messages, plus founder ruling R10
// (amounts non-decreasing). The one implementation: the builder, the publish guard and the
// settlement engine all call it.
export function validateTerms(t: Terms): string[] {
  const e: string[] = [];
  const isInt = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (t.currency !== "USD") e.push("currency must be USD");
  if (!Number.isSafeInteger(t.deliverablesTotal) || t.deliverablesTotal < 1) {
    e.push("deliverablesTotal must be an integer >= 1");
  }
  if (!isInt(t.baseCents)) e.push("baseCents must be a non-negative integer");
  if (!isInt(t.totalCapCents) || t.totalCapCents < t.baseCents) {
    e.push("totalCapCents must be an integer >= baseCents");
  }
  if (!isInt(t.bonus.capCents)) e.push("bonus.capCents must be a non-negative integer");

  const v = t.bonus.views;
  if (v) {
    if (!isInt(v.minViewsGate)) e.push("views.minViewsGate must be a non-negative integer");
    if (v.tiers.length === 0) e.push("views.tiers must not be empty");
    v.tiers.forEach((tier, i) => {
      if (!isInt(tier.thresholdViews) || !isInt(tier.amountCents)) {
        e.push(`views.tiers[${i}] must use non-negative integers`);
      }
      const previous = v.tiers[i - 1];
      if (i > 0 && previous && tier.thresholdViews <= previous.thresholdViews) {
        e.push("views.tiers thresholds must be strictly ascending");
      }
      // Founder ruling R10 (ADR-011): amounts never fall as thresholds rise, so more views can
      // never pay less (PRD 10.7.1 rule 15). Equal amounts are allowed. Not in Appendix E yet.
      if (i > 0 && previous && tier.amountCents < previous.amountCents) {
        e.push("views.tiers amounts must be non-decreasing");
      }
    });
  }

  const c = t.bonus.conversions;
  if (c) {
    if (!isInt(c.perConversionCents)) e.push("conversions.perConversionCents must be a non-negative integer");
    if (!Number.isSafeInteger(c.maxPaidConversions) || c.maxPaidConversions < 1) {
      e.push("conversions.maxPaidConversions must be an integer >= 1");
    }
  }

  for (const [name, ladder] of [
    ["customers", t.bonus.customers],
    ["revenue", t.bonus.revenue],
  ] as const) {
    if (!ladder) continue;
    if (ladder.tiers.length === 0) e.push(`${name}.tiers must not be empty`);
    ladder.tiers.forEach((tier, i) => {
      if (!isInt(tier.threshold) || tier.threshold < 1 || !isInt(tier.amountCents)) {
        e.push(`${name}.tiers[${i}] must use positive thresholds and non-negative integer amounts`);
      }
      const previous = ladder.tiers[i - 1];
      if (i > 0 && previous && tier.threshold <= previous.threshold) {
        e.push(`${name}.tiers thresholds must be strictly ascending`);
      }
      // Founder ruling R10 (ADR-011), as for the views ladder.
      if (i > 0 && previous && tier.amountCents < previous.amountCents) {
        e.push(`${name}.tiers amounts must be non-decreasing`);
      }
    });
  }
  return e;
}

export type TermsIssue = { field: string; rule: string; message: string };

export const hasPerformanceLadder = (terms: Terms): boolean =>
  Boolean(terms.bonus.views || terms.bonus.conversions || terms.bonus.customers || terms.bonus.revenue);

export const hasCommercialLadder = (terms: Terms): boolean =>
  Boolean(terms.bonus.customers || terms.bonus.revenue);

// A conversion bonus counts pixel or signed server events, so the pixel must be verified
// before the offer can go live (PRD 10.5.1 guard "pixel verified if conversion bonus").
export const hasConversionBonus = (terms: Terms): boolean => Boolean(terms.bonus.conversions);

export type OfferTermsContext = {
  terms: Terms;
  deliverableType: string;
  commercialSource: string | null;
};

// Everything validateTerms does not check but the PRD requires of an offer's terms.
export function validateOfferTerms({ terms, deliverableType, commercialSource }: OfferTermsContext): TermsIssue[] {
  const issues: TermsIssue[] = validateTerms(terms).map((message) => ({
    field: "terms",
    rule: "invalid",
    message,
  }));

  if (terms.baseCents < MIN_BASE_CENTS) {
    issues.push({
      field: "terms.baseCents",
      rule: "min",
      message: `Base pay must be at least ${formatUsd(MIN_BASE_CENTS)}.`,
    });
  }
  if (terms.totalCapCents > MAX_TOTAL_CAP_CENTS) {
    issues.push({
      field: "terms.totalCapCents",
      rule: "max",
      message: `The most you can pay cannot be more than ${formatUsd(MAX_TOTAL_CAP_CENTS)}.`,
    });
  }
  if (terms.deliverablesTotal > MAX_DELIVERABLES_PER_DEAL) {
    issues.push({
      field: "terms.deliverablesTotal",
      rule: "max",
      message: `A deal can have at most ${MAX_DELIVERABLES_PER_DEAL} deliverables.`,
    });
  }
  // D-34: UGC production pays a flat base; performance ladders are disabled.
  if (deliverableType === "ugc_production" && hasPerformanceLadder(terms)) {
    issues.push({
      field: "terms.bonus",
      rule: "ugc_no_ladders",
      message: "UGC production pays a flat base. Remove the performance bonuses.",
    });
  }
  // D-17: a customer or revenue ladder needs a verified source.
  if (hasCommercialLadder(terms) && !commercialSource) {
    issues.push({
      field: "commercial_source",
      rule: "required",
      message: "A customer or revenue bonus needs a verified source: Stripe or signed server events.",
    });
  }
  return issues;
}

// Plain-language summary returned with a new offer (PRD 10.6.3). All arithmetic is on
// integer cents. The wording follows the PRD example; it is copy and needs content review.
export function describeTerms(terms: Terms): string {
  const parts = [`You'll pay ${formatUsd(terms.baseCents)} for ${terms.deliverablesTotal} deliverables.`];
  if (hasPerformanceLadder(terms)) {
    const room = Math.max(0, subtractCents(terms.totalCapCents, terms.baseCents));
    const mostInBonuses = Math.min(terms.bonus.capCents, room);
    parts.push(`Up to ${formatUsd(mostInBonuses)} more in performance bonuses.`);
  }
  parts.push(`The most you can pay is ${formatUsd(terms.totalCapCents)}.`);
  return parts.join(" ");
}
