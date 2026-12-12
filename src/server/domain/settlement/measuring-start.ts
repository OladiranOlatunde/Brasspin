import { deliverableMachine, isTerminal, transitionDeal } from "@/server/domain/states";

// The rule that starts measuring (PRD 10.5.3: active --all deliverables terminal--> measuring) and sets
// settle_after (PRD 10.7.4 rules 1 and 5, EC-11: the last window end; the 48-hour grace of C-52 is
// added by the statement run, not here). Pure: it reads facts, has no clock and writes nothing. The
// deal machine names the states and the event; the deliverable machine says which states are terminal.

const DAY_MS = 24 * 60 * 60 * 1000;

export type MeasuringDeliverable = { status: string; firstPostedAt: Date | null };
export type MeasuringDeal = { status: string; measurementDays: number; deliverables: readonly MeasuringDeliverable[]; now: Date };

export type MeasuringPlan =
  | { kind: "wait"; reason: "not_active" | "no_deliverables" | "deliverable_not_terminal" | "all_lapsed_or_cancelled" }
  | { kind: "start"; from: string; to: string; settleAfterMs: number };

const isLapsedOrCancelled = (status: string) => status === "lapsed" || status === "cancelled";

export function planMeasuringStart(deal: MeasuringDeal): MeasuringPlan {
  const verdict = transitionDeal(deal.status, "deliverables_finished", "system", { allDeliverablesTerminal: true });
  if (!verdict.ok) return { kind: "wait", reason: "not_active" };
  if (deal.deliverables.length === 0) return { kind: "wait", reason: "no_deliverables" };
  if (deal.deliverables.some((item) => !isTerminal(deliverableMachine, item.status as never))) {
    return { kind: "wait", reason: "deliverable_not_terminal" };
  }
  // PRD 10.5.3 has its own edge for these (active -> lapsed); this rule does not take it.
  if (deal.deliverables.every((item) => isLapsedOrCancelled(item.status))) return { kind: "wait", reason: "all_lapsed_or_cancelled" };

  // Only approved deliverables are measured. With none approved (all rejected, say) there is nothing
  // to wait for, so the run lapses the deal (PRD 10.7.2) as soon as the grace is over.
  const ends = deal.deliverables.flatMap((item) =>
    item.status === "approved" && item.firstPostedAt !== null ? [item.firstPostedAt.getTime() + deal.measurementDays * DAY_MS] : [],
  );
  const settleAfterMs = ends.length > 0 ? Math.max(...ends) : deal.now.getTime();
  return { kind: "start", from: verdict.from, to: verdict.to, settleAfterMs };
}
