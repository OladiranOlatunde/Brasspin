import { assertSettleable } from "@/server/domain/settlement/guard";
import type {
  Cents,
  DeliverableMetrics,
  LadderProgress,
  Metrics,
  Terms,
} from "@/server/domain/settlement/types";

// One rung of a ladder: reaching `threshold` earns `amountCents`. Tiers within a ladder do not
// add up; the highest tier reached pays (PRD 10.7.1 rules 5, 6, 12, 13).
type Rung = { threshold: number; amountCents: Cents };

type ViewLadder = NonNullable<Terms["bonus"]["views"]>;

export const viewRungs = (ladder: ViewLadder): Rung[] =>
  ladder.tiers.map((tier) => ({ threshold: tier.thresholdViews, amountCents: tier.amountCents }));

// Thresholds are inclusive. validateTerms guarantees ascending thresholds, so the last rung
// reached is the highest.
export function ladderAmount(value: number, rungs: Rung[]): Cents {
  let amount = 0;
  for (const rung of rungs) if (value >= rung.threshold) amount = rung.amountCents;
  return amount;
}

// Per deliverable, the single highest eligible post: cross-posts of one deliverable never add up.
// A creator-reported post is eligible only if the founder accepted creator-reported numbers.
export function bestEligibleViews(deliverable: DeliverableMetrics, acceptCreatorReported: boolean): number {
  let best = 0;
  for (const post of deliverable.posts) {
    if (post.verification === "verified" || acceptCreatorReported) best = Math.max(best, post.views);
  }
  return best;
}

const largest = (values: number[]): number => values.reduce((a, b) => Math.max(a, b), 0);

function progressOf(
  ladder: LadderProgress["ladder"],
  current: number,
  rungs: Rung[],
): LadderProgress {
  let reached = -1;
  rungs.forEach((rung, index) => {
    if (current >= rung.threshold) reached = index;
  });
  const next = reached + 1 < rungs.length ? rungs[reached + 1] : undefined;
  return {
    ladder,
    current,
    reachedTierIndex: reached,
    reachedAmountCents: rungs[reached]?.amountCents ?? 0,
    nextThreshold: next ? next.threshold : null,
    remainingToNext: next ? next.threshold - current : null,
    nextAmountCents: next ? next.amountCents : null,
  };
}

// Used by the live progress meter and the earnings simulator. Pure; the same eligibility and the
// same guard as the statement, so the meter and the statement agree (INV-11).
export function escalatorProgress(terms: Terms, metrics: Metrics, acceptCreatorReported: boolean): LadderProgress[] {
  assertSettleable(terms, metrics);
  const out: LadderProgress[] = [];

  const views = terms.bonus.views;
  if (views) {
    const best = largest(
      metrics.deliverables.filter((d) => d.approved).map((d) => bestEligibleViews(d, acceptCreatorReported)),
    );
    out.push(progressOf("views", best >= views.minViewsGate ? best : 0, viewRungs(views)));
  }
  const customers = terms.bonus.customers;
  if (customers) {
    out.push(
      progressOf(
        "customers",
        metrics.paidCustomers ?? 0,
        customers.tiers.map((tier) => ({ threshold: tier.threshold, amountCents: tier.amountCents })),
      ),
    );
  }
  const revenue = terms.bonus.revenue;
  if (revenue) {
    out.push(
      progressOf(
        "revenue",
        metrics.netRevenueCents ?? 0,
        revenue.tiers.map((tier) => ({ threshold: tier.threshold, amountCents: tier.amountCents })),
      ),
    );
  }
  return out;
}
