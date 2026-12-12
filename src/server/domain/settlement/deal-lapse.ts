import { DELIVERABLE_STATUSES, type DeliverableStatus } from "@/server/domain/enums";
import { deliverableMachine, isTerminal, transitionDeal } from "@/server/domain/states";

// The rule behind PRD 10.5.3: active --all deliverables lapsed/cancelled--> lapsed (deal event
// `lapse`, actor system). Pure: it reads facts, has no clock and writes nothing.
//
// "Lapsed or cancelled" is read from the deliverable machine, not typed: a terminal status that is
// either the target of a lapse event, or one no event ever reaches (a cancelled deliverable is set
// by its deal being cancelled, not by a deliverable event). `approved` and `rejected` are terminal
// too, but a review event reaches them, so a deal holding one is not lapsed by this rule.
const lapseTargets = new Set<string>(
  deliverableMachine.transitions.filter((transition) => transition.event.startsWith("lapse")).map((transition) => transition.to),
);
const reached = new Set<string>(deliverableMachine.transitions.map((transition) => transition.to));

export const LAPSE_DELIVERABLE_STATUSES: readonly DeliverableStatus[] = DELIVERABLE_STATUSES.filter(
  (status) => isTerminal(deliverableMachine, status) && (lapseTargets.has(status) || !reached.has(status)),
);

export type LapseDeal = { status: string; deliverables: readonly { status: string }[] };

export type LapsePlan =
  | { kind: "wait"; reason: "not_active" | "no_deliverables" | "deliverable_not_lapsed_or_cancelled" }
  | { kind: "lapse"; from: string; to: string };

export function planDealLapse(deal: LapseDeal): LapsePlan {
  if (deal.deliverables.length === 0) {
    // Default (OQ-S14): a deal with no deliverables never moves.
    return { kind: "wait", reason: transitionDeal(deal.status, "lapse", "system", { allDeliverablesLapsedOrCancelled: true }).ok ? "no_deliverables" : "not_active" };
  }
  const allLapsedOrCancelled = deal.deliverables.every((item) => LAPSE_DELIVERABLE_STATUSES.some((status) => status === item.status));
  const verdict = transitionDeal(deal.status, "lapse", "system", { allDeliverablesLapsedOrCancelled: allLapsedOrCancelled });
  if (verdict.ok) return { kind: "lapse", from: verdict.from, to: verdict.to };
  if (verdict.reason === "guard_failed") return { kind: "wait", reason: "deliverable_not_lapsed_or_cancelled" };
  return { kind: "wait", reason: "not_active" };
}
