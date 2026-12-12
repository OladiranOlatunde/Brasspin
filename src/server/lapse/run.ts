import { LAPSE_DELIVERABLE_STATUSES, planDealLapse } from "@/server/domain/settlement/deal-lapse";
import { transitionDeal, type DealEvent } from "@/server/domain/states";
import type { LapseRepository } from "@/server/lapse/repository";

// The tick step that lapses a deal (PRD 10.5.3, deal event `lapse`, actor system). It finds active
// deals whose deliverables are all lapsed or cancelled, asks the pure rule for the move, and
// applies it through the repository.

export type DealLapseDeps = { repo: LapseRepository };

const EVENT: DealEvent = "lapse";

export function createDealLapse(deps: DealLapseDeps) {
  // Returns how many deals moved. A deal that fails is skipped, the rest still run, and the first
  // failure is thrown at the end so the tick reports the step as failed.
  async function run(input: { limit: number; requestId: string }): Promise<number> {
    const entry = transitionDeal("active", EVENT, "system", { allDeliverablesLapsedOrCancelled: true });
    if (!entry.ok) throw new Error("the deal machine has no lapse transition");
    const candidates = await deps.repo.findCandidates({ status: entry.from, lapsedOrCancelled: LAPSE_DELIVERABLE_STATUSES, limit: input.limit });
    let moved = 0;
    let failure: unknown;
    for (const deal of candidates) {
      try {
        const plan = planDealLapse({ status: deal.status, deliverables: deal.deliverables });
        if (plan.kind !== "lapse") continue;
        if (await deps.repo.lapse({ dealId: deal.dealId, from: plan.from, to: plan.to, event: EVENT, lapsedOrCancelled: LAPSE_DELIVERABLE_STATUSES, requestId: input.requestId })) moved += 1;
      } catch (error) {
        failure ??= error;
      }
    }
    if (failure !== undefined) throw failure;
    return moved;
  }

  return { run };
}

export type DealLapse = ReturnType<typeof createDealLapse>;
