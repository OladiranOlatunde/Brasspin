import { assertSettleable, safeCents } from "@/server/domain/settlement/guard";
import { bestEligibleViews, ladderAmount, viewRungs } from "@/server/domain/settlement/ladders";
import type { Breakdown, Cents, Decision, Line, Metrics, Terms } from "@/server/domain/settlement/types";

// The settlement math (PRD 10.7.1, Appendix E `compute`). Pure: no I/O, no clock, no randomness,
// no hashing, so the builder simulator can run the very same function in the browser. All money
// is integer cents; every division is a floor.

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);
const largest = (values: number[]): number => values.reduce((a, b) => Math.max(a, b), 0);

type Parts = {
  base: Cents;
  viewBonus: Cents;
  convBonus: Cents;
  custBonus: Cents;
  revBonus: Cents;
  bonusCapAdj: Cents; // <= 0
  totalCapAdj: Cents; // <= 0
  total: Cents;
  bonus: Cents;
};

function calculate(terms: Terms, metrics: Metrics, acceptReported: boolean): Parts {
  const approved = metrics.deliverables.filter((d) => d.approved);
  const k = Math.min(approved.length, terms.deliverablesTotal);

  // Base: full base if all delivered, otherwise prorated by approved count, rounded down (rule 2).
  const base =
    k >= terms.deliverablesTotal ? terms.baseCents : Math.floor(safeCents(terms.baseCents * k) / terms.deliverablesTotal);

  // Views: per deliverable, the single highest eligible post (rules 3 to 7). The gate never gates the base.
  let viewBonus = 0;
  const views = terms.bonus.views;
  if (views) {
    const rungs = viewRungs(views);
    const perDeliverable = approved.map((d) => {
      const best = bestEligibleViews(d, acceptReported);
      return best >= views.minViewsGate && best > 0 ? ladderAmount(best, rungs) : 0;
    });
    viewBonus = safeCents(views.mode === "best_deliverable_only" ? largest(perDeliverable) : sum(perDeliverable));
  }

  // Conversions: count only what is allowed, pay up to the maximum (rule 8).
  let convBonus = 0;
  const conversions = terms.bonus.conversions;
  if (conversions) {
    const countable = metrics.conversions.verified + (acceptReported ? metrics.conversions.creatorReported : 0);
    convBonus = safeCents(Math.min(countable, conversions.maxPaidConversions) * conversions.perConversionCents);
  }

  // Commercial ladders: the highest tier reached on each; ladders add to each other (rules 12, 13).
  // They read only paidCustomers and netRevenueCents, which are verified or founder-signed data.
  // Creator-reported numbers have no path into them (IR-21).
  const custBonus = terms.bonus.customers
    ? ladderAmount(
        metrics.paidCustomers ?? 0,
        terms.bonus.customers.tiers.map((t) => ({ threshold: t.threshold, amountCents: t.amountCents })),
      )
    : 0;
  const revBonus = terms.bonus.revenue
    ? ladderAmount(
        metrics.netRevenueCents ?? 0,
        terms.bonus.revenue.tiers.map((t) => ({ threshold: t.threshold, amountCents: t.amountCents })),
      )
    : 0;

  // Caps: the bonus cap first, then the total cap (rules 9, 14).
  const rawBonus = safeCents(viewBonus + convBonus + custBonus + revBonus);
  const bonusAfterCap = Math.min(rawBonus, terms.bonus.capCents);
  const bonusCapAdj = bonusAfterCap - rawBonus;
  const totalBeforeCap = safeCents(base + bonusAfterCap);
  const totalAfterCap = Math.min(totalBeforeCap, terms.totalCapCents);
  const totalCapAdj = totalAfterCap - totalBeforeCap;

  return {
    base,
    viewBonus,
    convBonus,
    custBonus,
    revBonus,
    bonusCapAdj,
    totalCapAdj,
    total: totalAfterCap,
    bonus: totalAfterCap - base,
  };
}

function linesOf(terms: Terms, parts: Parts): Line[] {
  const lines: Line[] = [{ code: "BASE", label: "Base pay for approved deliverables", cents: parts.base }];
  if (terms.bonus.views) lines.push({ code: "VIEW_BONUS", label: "View milestone bonus", cents: parts.viewBonus });
  if (terms.bonus.conversions) lines.push({ code: "CONVERSION_BONUS", label: "Conversion bonus", cents: parts.convBonus });
  if (terms.bonus.customers) {
    lines.push({ code: "CUSTOMER_BONUS", label: "Paid-customer milestone bonus", cents: parts.custBonus });
  }
  if (terms.bonus.revenue) {
    lines.push({ code: "REVENUE_BONUS", label: "Attributed-revenue milestone bonus", cents: parts.revBonus });
  }
  if (parts.bonusCapAdj !== 0) lines.push({ code: "BONUS_CAP_ADJUSTMENT", label: "Bonus cap applied", cents: parts.bonusCapAdj });
  if (parts.totalCapAdj !== 0) lines.push({ code: "TOTAL_CAP_ADJUSTMENT", label: "Total cap applied", cents: parts.totalCapAdj });
  return lines;
}

// Throws on terms or metrics that cannot be settled. Same inputs, same output, every time.
export function computeBreakdown(terms: Terms, metrics: Metrics, decision: Decision): Breakdown {
  assertSettleable(terms, metrics);
  const result = calculate(terms, metrics, decision.acceptCreatorReported);
  // What accepting the creator-reported numbers would add; shown to the founder, never paid (rule 10).
  const wouldAdd = decision.acceptCreatorReported ? 0 : calculate(terms, metrics, true).total - result.total;
  return {
    lines: linesOf(terms, result),
    baseCents: result.base,
    bonusCents: result.bonus,
    totalCents: result.total,
    excludedCreatorReportedWouldAddCents: wouldAdd,
  };
}
