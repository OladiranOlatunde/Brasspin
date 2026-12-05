import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import type { DashTask } from "@/components/dashboard/next-task";
import { DELIVERABLE_LIMITS } from "./deliverable-limits";
import { addDays } from "@/components/dashboard/day-math";
import { itemLabel } from "./deliverable-labels";
import { nextStep } from "./deliverable-rules";
import type { DealDeliverables } from "./deliverable-types";

export function deliverablesHref(dealId: string): string {
  return `/creator/deals/${encodeURIComponent(dealId)}/deliverables`;
}

export function deliverableHref(dealId: string, n: number): string {
  return `${deliverablesHref(dealId)}/${n}`;
}

export function evidenceHref(dealId: string, n: number): string {
  return `${deliverableHref(dealId, n)}/evidence`;
}

// What needs the creator in one deal, before ranking (the same ranking the dashboards use). Numbers the creator must
// report are "money" because they change what a statement can count; the rest are deadlines.
export function deliverableTasks(deal: DealDeliverables): DashTask[] {
  const tasks: DashTask[] = [];
  for (const d of deal.deliverables) {
    const step = nextStep(d);
    const item = itemLabel(d);
    switch (step) {
      case "submit_draft":
        tasks.push({
          id: `draft:${d.n}`,
          kind: "other",
          title: fillCopy(copy["dv.task.submit_draft"], { item }),
          detail: d.founderNote,
          dueOn: d.dueOn,
          href: deliverableHref(deal.dealId, d.n),
          actionLabel: copy["dv.action.submit_draft"],
        });
        break;
      case "log_post":
        tasks.push({
          id: `post:${d.n}`,
          kind: "other",
          title: fillCopy(copy["dv.task.log_post"], { item }),
          dueOn: d.dueOn,
          href: deliverableHref(deal.dealId, d.n),
          actionLabel: copy["dv.action.log_post"],
        });
        break;
      case "resubmit_post":
        tasks.push({
          id: `fix:${d.n}`,
          kind: "other",
          title: fillCopy(copy["dv.task.resubmit_post"], { item }),
          detail: d.founderNote,
          dueOn: d.fixDueOn,
          href: deliverableHref(deal.dealId, d.n),
          actionLabel: copy["dv.action.resubmit_post"],
        });
        break;
      case "add_numbers":
        tasks.push({
          id: `numbers:${d.n}`,
          kind: "money",
          title: fillCopy(copy["dv.task.add_numbers"], { item }),
          detail: copy["dv.task.add_numbers.detail"],
          href: evidenceHref(deal.dealId, d.n),
          actionLabel: copy["dv.action.add_numbers"],
        });
        break;
      case "waiting":
      case "none":
        break;
    }
  }
  return tasks;
}

// When a posted deliverable approves itself if the founder does nothing (PRD US-06).
export function autoApproveOn(postedOn: string): string | null {
  return addDays(postedOn, DELIVERABLE_LIMITS.AUTO_APPROVE_DAYS);
}
