import { deliverableMachine, isTerminal, transitionDeal } from "@/server/domain/states";
import { DELIVERABLE_STATUSES } from "@/server/domain/enums";
import { planMeasuringStart } from "@/server/domain/settlement/measuring-start";
import type { MeasuringRepository } from "@/server/measuring/repository";

// The tick step that starts measuring (PRD 10.5.3). It finds active deals whose deliverables are all
// terminal, asks the pure rule for the move and settle_after, and applies it through the repository.

export type MeasuringStartDeps = { repo: MeasuringRepository };

export function createMeasuringStart(deps: MeasuringStartDeps) {
  // Taken from the deliverable machine (states with no way out), so no status literal lives here.
  const terminalStatuses = DELIVERABLE_STATUSES.filter((status) => isTerminal(deliverableMachine, status));

  // Returns how many deals moved. A deal that fails is skipped, the rest still run, and the first
  // failure is thrown at the end so the tick reports the step as failed.
  async function run(input: { now: Date; limit: number; requestId: string }): Promise<number> {
    const entry = transitionDeal("active", "deliverables_finished", "system", { allDeliverablesTerminal: true });
    if (!entry.ok) throw new Error("the deal machine has no deliverables_finished transition");
    const candidates = await deps.repo.findCandidates({ status: entry.from, terminalStatuses, limit: input.limit });
    let moved = 0;
    let failure: unknown;
    for (const deal of candidates) {
      try {
        const plan = planMeasuringStart({ status: deal.status, measurementDays: deal.measurementDays, deliverables: deal.deliverables, now: input.now });
        if (plan.kind !== "start") continue;
        if (await deps.repo.start({ dealId: deal.dealId, from: plan.from, to: plan.to, terminalStatuses, settleAfter: new Date(plan.settleAfterMs), requestId: input.requestId })) moved += 1;
      } catch (error) {
        failure ??= error;
      }
    }
    if (failure !== undefined) throw failure;
    return moved;
  }

  return { run };
}

export type MeasuringStart = ReturnType<typeof createMeasuringStart>;
