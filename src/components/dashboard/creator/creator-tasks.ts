import { CREATOR_COPY as copy } from "@/components/copy/creator-dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { APPLY_LIMITS } from "@/components/flows/apply/apply-limits";
import { formatCents } from "@/components/money/currency";
import type { DealRow } from "../deal-types";
import type { DashTask } from "../next-task";

// What needs the creator, before ranking. A pure read of the deal rows: no state and no money maths.
// The creator confirms terms, delivers, and acknowledges a payment the founder marked paid (PRD 10.5.3).
// Marked paid is the founder's word, not the creator's confirmation, so it is asked for and never assumed.
export function creatorTasks(rows: readonly DealRow[]): DashTask[] {
  const tasks: DashTask[] = [];
  for (const row of rows) {
    if (row.kind !== "deal") continue;
    const startup = row.counterpart;
    switch (row.status) {
      case "awaiting_confirmation":
        tasks.push({
          id: `confirm:${row.id}`,
          kind: "other",
          title: fillCopy(copy["cd.task.confirm.title"], { startup }),
          detail: fillCopy(copy["cd.task.confirm.detail"], { startup, hours: APPLY_LIMITS.CONFIRM_HOURS }),
          dueOn: row.dueOn,
          href: row.href,
          actionLabel: copy["cd.task.confirm.action"],
        });
        break;
      case "invited":
        tasks.push({
          id: `invited:${row.id}`,
          kind: "other",
          title: fillCopy(copy["cd.task.invited.title"], { startup }),
          detail: copy["cd.task.invited.detail"],
          dueOn: row.dueOn,
          href: row.href,
          actionLabel: copy["cd.task.invited.action"],
        });
        break;
      case "active":
        tasks.push({
          id: `deliver:${row.id}`,
          kind: "other",
          title: fillCopy(copy["cd.task.deliver.title"], { startup }),
          detail: copy["cd.task.deliver.detail"],
          dueOn: row.dueOn,
          href: row.href,
          actionLabel: copy["cd.task.deliver.action"],
        });
        break;
      case "paid_marked":
        tasks.push({
          id: `paid:${row.id}`,
          kind: "money",
          title: fillCopy(copy["cd.task.paid.title"], { startup }),
          detail: fillCopy(copy["cd.task.paid.detail"], { pay: formatCents(row.payCents) }),
          dueOn: row.dueOn,
          href: row.href,
          actionLabel: copy["cd.task.paid.action"],
        });
        break;
      default:
        break;
    }
  }
  return tasks;
}

export function pendingApplications(rows: readonly DealRow[]): readonly DealRow[] {
  return rows.filter((row) => row.kind === "application" && row.status === "submitted");
}
