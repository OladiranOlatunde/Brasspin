import { LATE_EVENT_GRACE_HOURS, STATEMENT_REVIEW_DAYS } from "@/config/constants";
import { computeSettlement } from "@/server/domain/settlement";
import type { Decision, Metrics, Settlement, Terms } from "@/server/domain/settlement/types";
import { transitionDeal } from "@/server/domain/states";
import { verifyCanonicalHash } from "@/server/domain/canon";
import { termsSchema } from "@/server/domain/terms";

// The statement run (PRD 10.7.2, tick T8 and T9) as a pure decision. It reads facts and returns what
// the tick should do; it writes nothing and has no clock. The money is computed by computeSettlement,
// the one settlement function, never re-implemented here (AGENTS.md 4.3). The deal machine names the
// states and checks the guards, so no status literal lives in this file.

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export type StatementRunDeal = {
  status: string;
  // The frozen snapshot exactly as stored, so the INV-13 hash is checked on what is in the database.
  termsSnapshot: unknown;
  termsHash: string;
  canonVersion: number;
  settleAfter: Date | null;
  reviewDeadline: Date | null;
  // Null until the founder decides (deals.founder_decision_accept_reported).
  founderAcceptsReported: boolean | null;
};

export type StatementRunInput = { deal: StatementRunDeal; metrics: Metrics; now: Date };

export type BlockReason = "terms_hash_mismatch" | "invalid_terms" | "invalid_metrics";

export type StatementRunPlan =
  | { kind: "not_due"; reason: "not_in_a_run_state" | "before_settle_after" | "late_event_grace_open" | "review_window_open" }
  // No statement is issued and the deal stays where it is; the operator is alerted (INV-13, US-10).
  | { kind: "blocked"; reason: BlockReason; detail: string }
  // PRD 10.7.2: no approved deliverable. No settlement is written.
  | { kind: "lapse"; from: string; to: string }
  | { kind: "route_to_review"; from: string; to: string; reviewDeadlineMs: number; wouldAddCents: number }
  | {
      kind: "issue";
      from: string;
      to: string;
      // measuring -> statement_issued (T8) or awaiting_founder_review -> statement_issued (T9).
      step: "settle" | "review_deadline";
      decision: Decision;
      // True when the plan itself decides the founder's answer (silence); the repository stores it.
      recordFounderDecision: boolean;
      settlement: Settlement;
      // Exactly what settlement.inputsHash covers; stored with the statement (INV-09).
      inputs: { terms: Terms; metrics: Metrics; decision: Decision };
    };

const blocked = (reason: BlockReason, detail: string): StatementRunPlan => ({ kind: "blocked", reason, detail });

// Terms are checked against their stored hash first (INV-13), then parsed into the typed Terms the
// engine reads. A snapshot that cannot be parsed is also a block: it is not what both sides agreed.
function frozenTerms(deal: StatementRunDeal): Terms | StatementRunPlan {
  if (!verifyCanonicalHash(deal.termsSnapshot, deal.termsHash, deal.canonVersion)) {
    return blocked("terms_hash_mismatch", "The stored terms no longer match their hash.");
  }
  const parsed = termsSchema.safeParse(deal.termsSnapshot);
  if (!parsed.success) return blocked("invalid_terms", "The stored terms are not valid terms.");
  return parsed.data;
}

const isPlan = (value: Terms | StatementRunPlan): value is StatementRunPlan => "kind" in value;

// computeSettlement throws on terms or metrics it cannot settle; that is a block, not a crash, so one
// bad deal cannot stop the rest of the batch.
function settle(terms: Terms, metrics: Metrics, decision: Decision): Settlement | StatementRunPlan {
  try {
    return computeSettlement(terms, metrics, decision);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return blocked(message.startsWith("Invalid metrics") ? "invalid_metrics" : "invalid_terms", message);
  }
}

const isBlock = (value: Settlement | StatementRunPlan): value is StatementRunPlan => "kind" in value;

export function planStatementRun(input: StatementRunInput): StatementRunPlan {
  const { deal, metrics, now } = input;
  const graceMs = LATE_EVENT_GRACE_HOURS * HOUR_MS;

  if (deal.status === "awaiting_founder_review") return planReviewDeadline(input);

  if (deal.status !== "measuring" || deal.settleAfter === null) return { kind: "not_due", reason: "not_in_a_run_state" };
  if (now.getTime() < deal.settleAfter.getTime()) return { kind: "not_due", reason: "before_settle_after" };
  // C-52: settlement runs only after the late-event grace.
  if (now.getTime() < deal.settleAfter.getTime() + graceMs) return { kind: "not_due", reason: "late_event_grace_open" };

  const anyApproved = metrics.deliverables.some((d) => d.approved);
  if (!anyApproved) {
    const verdict = transitionDeal(deal.status, "lapse_no_approved", "tick", { settleAfterPassed: true, noApprovedDeliverable: true });
    if (!verdict.ok) throw new Error("the deal machine has no lapse_no_approved transition");
    return { kind: "lapse", from: verdict.from, to: verdict.to };
  }

  const terms = frozenTerms(deal);
  if (isPlan(terms)) return terms;

  // The founder has not decided yet, so the first pass excludes creator-reported numbers; what they
  // would add tells us whether a review is needed at all (PRD 10.7.2).
  const excluded: Decision = { acceptCreatorReported: false };
  const first = settle(terms, metrics, excluded);
  if (isBlock(first)) return first;

  if (first.excludedCreatorReportedWouldAddCents > 0) {
    const verdict = transitionDeal(deal.status, "route_to_review", "tick", {
      settleAfterPassed: true,
      hasApprovedDeliverable: true,
      creatorReportedItemsWouldChangeResult: true,
    });
    if (!verdict.ok) throw new Error("the deal machine has no route_to_review transition");
    return {
      kind: "route_to_review",
      from: verdict.from,
      to: verdict.to,
      // Epoch milliseconds: this module builds no Date (the settlement directory stays free of clocks).
      reviewDeadlineMs: now.getTime() + STATEMENT_REVIEW_DAYS * DAY_MS,
      wouldAddCents: first.excludedCreatorReportedWouldAddCents,
    };
  }

  const verdict = transitionDeal(deal.status, "issue_statement", "tick", {
    settleAfterPassed: true,
    hasApprovedDeliverable: true,
    noCreatorReportedItemsThatChangeResult: true,
    termsHashMatches: true,
  });
  if (!verdict.ok) throw new Error("the deal machine has no issue_statement transition");
  return { kind: "issue", from: verdict.from, to: verdict.to, step: "settle", decision: excluded, recordFounderDecision: false, settlement: first, inputs: { terms, metrics, decision: excluded } };
}

// T9: the review deadline passed with no decision. Silence means the founder excludes (accept = false).
function planReviewDeadline({ deal, metrics, now }: StatementRunInput): StatementRunPlan {
  if (deal.reviewDeadline === null) return { kind: "not_due", reason: "not_in_a_run_state" };
  if (now.getTime() < deal.reviewDeadline.getTime()) return { kind: "not_due", reason: "review_window_open" };

  const terms = frozenTerms(deal);
  if (isPlan(terms)) return terms;

  const decision: Decision = { acceptCreatorReported: deal.founderAcceptsReported ?? false };
  const settlement = settle(terms, metrics, decision);
  if (isBlock(settlement)) return settlement;

  const verdict = transitionDeal(deal.status, "review_deadline_elapsed", "tick", { reviewDeadlinePassed: true, termsHashMatches: true });
  if (!verdict.ok) throw new Error("the deal machine has no review_deadline_elapsed transition");
  return {
    kind: "issue",
    from: verdict.from,
    to: verdict.to,
    step: "review_deadline",
    decision,
    recordFounderDecision: deal.founderAcceptsReported === null,
    settlement,
    inputs: { terms, metrics, decision },
  };
}
