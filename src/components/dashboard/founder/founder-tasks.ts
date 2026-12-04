import { FOUNDER_COPY as copy } from "@/components/copy/founder-dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatCents } from "@/components/money/currency";
import { addDays } from "../day-math";
import type { DealRow } from "../deal-types";
import type { DashTask } from "../next-task";
import { FOUNDER_LIMITS } from "./founder-limits";
import type { FounderData } from "./founder-types";

const DEALS_HREF = "/founder/deals";

function applicantTasks(rows: readonly DealRow[]): DashTask[] {
  const byOffer = new Map<string, DealRow[]>();
  for (const row of rows) {
    if (row.kind !== "application" || row.status !== "submitted") continue;
    byOffer.set(row.offerTitle, [...(byOffer.get(row.offerTitle) ?? []), row]);
  }
  return [...byOffer.entries()].map(([offer, group]) => {
    const oldest = group.map((row) => row.updatedOn).sort()[0] ?? "";
    return {
      id: `applicants:${offer}`,
      kind: "applicant",
      title: group.length === 1 ? copy["fd.task.applicants.one"] : fillCopy(copy["fd.task.applicants.many"], { n: group.length }),
      detail: fillCopy(copy["fd.task.applicants.detail"], { offer, days: FOUNDER_LIMITS.APPLICATION_AUTO_CLOSE_DAYS }),
      dueOn: addDays(oldest, FOUNDER_LIMITS.APPLICATION_AUTO_CLOSE_DAYS) ?? undefined,
      href: DEALS_HREF,
      actionLabel: copy["fd.task.applicants.action"],
    };
  });
}

function dealTasks(rows: readonly DealRow[]): DashTask[] {
  const tasks: DashTask[] = [];
  for (const row of rows) {
    if (row.kind !== "deal") continue;
    if (row.status === "statement_issued") {
      tasks.push({
        id: `pay:${row.id}`,
        kind: "money",
        title: fillCopy(copy["fd.task.pay.title"], { creator: row.counterpart }),
        detail: fillCopy(copy["fd.task.pay.detail"], { pay: formatCents(row.payCents), creator: row.counterpart }),
        dueOn: row.dueOn,
        href: row.href,
        actionLabel: copy["fd.task.pay.action"],
      });
    } else if (row.status === "awaiting_founder_review") {
      tasks.push({
        id: `review:${row.id}`,
        kind: "money",
        title: fillCopy(copy["fd.task.review.title"], { creator: row.counterpart }),
        detail: copy["fd.task.review.detail"],
        dueOn: addDays(row.updatedOn, FOUNDER_LIMITS.REVIEW_AUTO_ISSUE_DAYS) ?? undefined,
        href: row.href,
        actionLabel: copy["fd.task.review.action"],
      });
    }
  }
  return tasks;
}

function offerTasks({ offers, rows }: FounderData): DashTask[] {
  const tasks: DashTask[] = [];
  for (const offer of offers) {
    if (offer.status === "draft") {
      tasks.push({
        id: `draft:${offer.title}`,
        kind: "other",
        title: copy["fd.task.draft.title"],
        detail: fillCopy(copy["fd.task.draft.detail"], { offer: offer.title }),
        href: offer.href,
        actionLabel: copy["fd.task.draft.action"],
      });
    } else if (offer.status === "live" && !rows.some((row) => row.offerTitle === offer.title)) {
      tasks.push({
        id: `share:${offer.title}`,
        kind: "other",
        title: copy["fd.task.share.title"],
        detail: fillCopy(copy["fd.task.share.detail"], { offer: offer.title, n: offer.slotsLeft }),
        href: offer.href,
        actionLabel: copy["fd.task.share.action"],
      });
    }
  }
  return tasks;
}

// What needs the founder, before ranking. A pure read of the offers and deal rows: it holds no state and does no money maths.
// Applications are answered, statements paid and results reviewed by the founder (PRD 10.5.2, 10.5.3).
export function founderTasks(data: FounderData): DashTask[] {
  return [...applicantTasks(data.rows), ...dealTasks(data.rows), ...offerTasks(data)];
}
