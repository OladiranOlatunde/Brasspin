import Link from "next/link";
import type { ReactNode } from "react";
import { DASHBOARD_COPY as copy } from "@/components/copy/dashboard";
import { buttonStyles } from "@/components/ui/button-styles";
import { dueLabel } from "./deal-labels";
import type { DashTask } from "./next-task";

type NextThingCardProps = {
  task: DashTask | null;
  todayIso: string;
  quiet: { body: string; action?: ReactNode };
};

// FES-001 DR-14 and section 12.4: one region, visually dominant, with one button. It owns the screen's ink button.
// With nothing to do it says so calmly and offers the next useful action.
export function NextThingCard({ task, todayIso, quiet }: NextThingCardProps) {
  return (
    <section aria-labelledby="next-thing" className="flex flex-col gap-4 rounded-xl border border-ink bg-surface p-6">
      {task ? (
        <>
          <p className="text-caption text-ink-muted">{copy["dash.next.label"]}</p>
          <div className="flex flex-col gap-2">
            <h2 id="next-thing" className="text-title-2 font-semibold text-ink">
              {task.title}
            </h2>
            {task.detail ? <p className="max-w-prose text-body text-ink-soft">{task.detail}</p> : null}
            {task.dueOn ? <p className="text-label text-ink">{dueLabel(task.dueOn, todayIso)}</p> : null}
          </div>
          <Link href={task.href} className={buttonStyles({ className: "self-start" })}>
            {task.actionLabel}
          </Link>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <h2 id="next-thing" className="text-title-2 font-semibold text-ink">
              {copy["dash.quiet.title"]}
            </h2>
            <p className="max-w-prose text-body text-ink-soft">{quiet.body}</p>
          </div>
          {quiet.action ? <div>{quiet.action}</div> : null}
        </>
      )}
    </section>
  );
}
