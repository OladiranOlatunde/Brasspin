import { LATE_EVENT_GRACE_HOURS } from "@/config/constants";
import { planStatementRun } from "@/server/domain/settlement/statement-run";
import type { StatementRunRepository } from "@/server/statements/repository";

// The tick's statement run (PRD 10.7.2, T8 and T9). It finds due deals, asks the pure planner what to
// do for each, and applies the answer through the repository. It holds no money logic: the amounts
// come from computeSettlement through planStatementRun.

const HOUR_MS = 3_600_000;

export type StatementRunDeps = {
  repo: StatementRunRepository;
  newSettlementId: () => string;
};

export type StatementRunCounts = { lapsed: number; routed: number; issued: number; blocked: number };

// A deal status taken from the deal machine (measuring, or awaiting_founder_review), never typed here.
export type StatementRunStatus = string;

export function createStatementRun(deps: StatementRunDeps) {
  const graceMs = LATE_EVENT_GRACE_HOURS * HOUR_MS;

  // One pass over one status. A deal that fails is skipped, the rest still run, and the first
  // failure is thrown at the end so the tick reports the step as failed.
  async function run(status: StatementRunStatus, input: { now: Date; limit: number; requestId: string }): Promise<StatementRunCounts> {
    const { now, limit, requestId } = input;
    const counts: StatementRunCounts = { lapsed: 0, routed: 0, issued: 0, blocked: 0 };
    const dueBy = status === "measuring" ? new Date(now.getTime() - graceMs) : now;
    const due = await deps.repo.findDue({ status, dueBy, limit });
    let failure: unknown;

    for (const deal of due) {
      try {
        const metrics = await deps.repo.loadMetrics({ dealId: deal.id, conversionEvent: deal.conversionEvent, graceMs });
        const plan = planStatementRun({ deal, metrics, now });
        const move = { dealId: deal.id, now, requestId };
        switch (plan.kind) {
          case "not_due":
            break;
          case "blocked":
            if (await deps.repo.flagBlocked({ dealId: deal.id, reason: plan.reason, detail: plan.detail, requestId })) counts.blocked += 1;
            break;
          case "lapse":
            if (await deps.repo.lapse({ ...move, from: plan.from, to: plan.to })) counts.lapsed += 1;
            break;
          case "route_to_review":
            if (await deps.repo.routeToReview({ ...move, from: plan.from, to: plan.to, reviewDeadline: new Date(plan.reviewDeadlineMs), wouldAddCents: plan.wouldAddCents })) counts.routed += 1;
            break;
          case "issue":
            if (
              await deps.repo.issue({
                ...move,
                from: plan.from,
                to: plan.to,
                settlementId: deps.newSettlementId(),
                termsHash: deal.termsHash,
                canonVersion: deal.canonVersion,
                settlement: plan.settlement,
                inputs: plan.inputs,
                acceptCreatorReported: plan.decision.acceptCreatorReported,
                recordFounderDecision: plan.recordFounderDecision,
                step: plan.step,
              })
            ) {
              counts.issued += 1;
            }
            break;
        }
      } catch (error) {
        failure ??= error;
      }
    }
    if (failure !== undefined) throw failure;
    return counts;
  }

  return { run };
}

export type StatementRun = ReturnType<typeof createStatementRun>;
