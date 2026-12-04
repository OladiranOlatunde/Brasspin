import Link from "next/link";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { DASHBOARD_COPY as dashCopy } from "@/components/copy/dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { dueLabel } from "@/components/dashboard/deal-labels";
import { formatDay } from "@/components/offers/format-day";
import { buttonStyles } from "@/components/ui/button-styles";
import { DeliverableDetails } from "./deliverable-details";
import { itemLabel, stateLabel } from "./deliverable-labels";
import { nextStep, type NextStep } from "./deliverable-rules";
import { deliverableHref, evidenceHref } from "./deliverable-tasks";
import type { DealDeliverables } from "./deliverable-types";

type DeliverableListProps = { deal: DealDeliverables; todayIso: string };

const ACTION_KEY = {
  submit_draft: "dv.action.submit_draft",
  log_post: "dv.action.log_post",
  resubmit_post: "dv.action.resubmit_post",
  add_numbers: "dv.action.add_numbers",
} as const;

function hasAction(step: NextStep): step is keyof typeof ACTION_KEY {
  return step in ACTION_KEY;
}

// Every deliverable in a deal, with what it needs, when, and where it stands (PRD US-06). Each card's action is
// secondary: the one ink button on the page belongs to the "next thing" card above the list.
export function DeliverableList({ deal, todayIso }: DeliverableListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {deal.deliverables.map((d) => {
        const step = nextStep(d);
        const due = d.state === "fix_requested" && d.fixDueOn ? d.fixDueOn : d.dueOn;
        const open = d.state === "pending" || d.state === "changes_requested" || d.state === "draft_approved" || d.state === "fix_requested";
        return (
          <li key={d.n} className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <Link href={deliverableHref(deal.dealId, d.n)} className="min-w-0 text-body text-ink underline underline-offset-2">
                {itemLabel(d)}
              </Link>
              <span className="text-label text-ink">{stateLabel(d.state)}</span>
            </div>
            <p className="text-caption text-ink-muted">{open ? dueLabel(due, todayIso) : fillCopy(dashCopy["dash.due.date"], { date: formatDay(due) })}</p>
            {step === "waiting" ? (
              <p className="text-caption text-ink-soft">{fillCopy(dashCopy["dash.wait.them"], { name: deal.startupName })}</p>
            ) : null}
            {hasAction(step) ? (
              <Link
                href={step === "add_numbers" ? evidenceHref(deal.dealId, d.n) : deliverableHref(deal.dealId, d.n)}
                className={buttonStyles({ variant: "secondary", className: "self-start" })}
              >
                {copy[ACTION_KEY[step]]}
              </Link>
            ) : null}
            <details className="text-caption text-ink-soft">
              <summary className="inline-flex min-h-11 cursor-pointer items-center text-label text-brand underline underline-offset-2">
                {copy["dv.details"]}
              </summary>
              <DeliverableDetails deliverable={d} />
            </details>
          </li>
        );
      })}
    </ul>
  );
}
