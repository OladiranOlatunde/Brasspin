import { INVITES_COPY as copy } from "@/components/copy/invites";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatDay } from "@/components/offers/format-day";
import type { FounderOfferSummary, InvitePreview, Terms } from "./invite-types";
import type { TermsBlockData } from "./terms-block";

export type DeliverableKind = FounderOfferSummary["deliverableType"];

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

export function termsBonusLines(terms: Terms, deliverableType?: DeliverableKind): BonusLine[] {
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

// What the creator's invite prints, from the server's TokenView. Due dates are days after the creator confirms.
export function creatorTermsData(preview: InvitePreview): TermsBlockData {
  const { rights } = preview;
  const lines: string[] = [];
  if (rights.organicRepost) lines.push(copy["invite.terms.rights.organic_repost"]);
  if (rights.paidAdsDays > 0) lines.push(fillCopy(copy["invite.terms.rights.paid_ads"], { days: rights.paidAdsDays }));
  if (rights.sparkCode) lines.push(copy["invite.terms.rights.spark_code"]);
  if (rights.crossPost) lines.push(copy["invite.terms.rights.cross_post"]);
  if (rights.collabPost) lines.push(copy["invite.terms.rights.collab_post"]);
  return {
    terms: preview.terms,
    deliverables: preview.deliverables.map((row) => ({ what: row.title, due: fillCopy(copy["invite.terms.due.after"], { days: row.dueInDays }) })),
    rights: lines.length > 0 ? lines : [copy["invite.terms.rights.none"]],
    payment: copy[`invite.terms.payment.${preview.payment}`],
  };
}

// What the founder's preview prints, from the offer being sent (which does have calendar dates).
export function founderTermsData(offer: FounderOfferSummary): TermsBlockData {
  return {
    terms: offer.terms,
    deliverables: offer.deliverables.map((row) => ({ what: `${row.quantity} × ${row.format}`, due: formatDay(row.dueDate) })),
    rights: [copy[`invite.terms.rights.${offer.usageRights}`]],
    payment: fillCopy(copy["invite.terms.payment.days"], { days: offer.paymentDays }),
    deliverableType: offer.deliverableType,
  };
}
