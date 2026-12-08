import type { InvitePreview, Terms } from "./invite-types";

// The bonus conditions of a frozen terms snapshot, as data a screen can render. It restates what the snapshot holds
// and does no money maths: amounts are the snapshot's own integer cents.
export type BonusLine =
  | { kind: "none" }
  | { kind: "ugc" }
  | { kind: "views_gate"; views: number }
  | { kind: "views_mode_best" }
  | { kind: "views_mode_each" }
  | { kind: "views_tier"; thresholdViews: number; cents: number }
  | { kind: "conversions"; event: "signup" | "trial" | "purchase"; cents: number; max: number }
  | { kind: "customer_tier"; threshold: number; cents: number }
  | { kind: "revenue_tier"; thresholdCents: number; cents: number }
  | { kind: "verified_only" }
  | { kind: "bonus_cap"; cents: number };

export function termsBonusLines(terms: Terms, deliverableType: InvitePreview["deliverableType"]): BonusLine[] {
  // UGC production: every performance ladder is off and the base fee is never gated (D-34).
  if (deliverableType === "ugc_production") return [{ kind: "ugc" }];
  const { views, conversions, customers, revenue, capCents } = terms.bonus;
  const lines: BonusLine[] = [];
  if (views) {
    lines.push({ kind: "views_gate", views: views.minViewsGate });
    lines.push({ kind: views.mode === "best_deliverable_only" ? "views_mode_best" : "views_mode_each" });
    for (const tier of views.tiers) lines.push({ kind: "views_tier", thresholdViews: tier.thresholdViews, cents: tier.amountCents });
  }
  if (conversions) lines.push({ kind: "conversions", event: conversions.event, cents: conversions.perConversionCents, max: conversions.maxPaidConversions });
  if (customers) {
    for (const tier of customers.tiers) lines.push({ kind: "customer_tier", threshold: tier.threshold, cents: tier.amountCents });
    lines.push({ kind: "verified_only" });
  }
  if (revenue) {
    for (const tier of revenue.tiers) lines.push({ kind: "revenue_tier", thresholdCents: tier.threshold, cents: tier.amountCents });
    lines.push({ kind: "verified_only" });
  }
  if (lines.length === 0) return [{ kind: "none" }];
  lines.push({ kind: "bonus_cap", cents: capCents });
  return lines;
}
