import Link from "next/link";
import { DASHBOARD_COPY as copy } from "@/components/copy/dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { dueLabel } from "./deal-labels";
import type { DashTask } from "./next-task";

type TaskListProps = {
  tasks: readonly DashTask[];
  hidden: number;
  allHref: string;
  todayIso: string;
};

// The quiet list under the next-thing card: at most five, then "See all" (FES-001 section 12.4).
export function TaskList({ tasks, hidden, allHref, todayIso }: TaskListProps) {
  if (tasks.length === 0) return null;
  return (
    <section aria-labelledby="task-list" className="flex flex-col gap-2">
      <h2 id="task-list" className="text-label text-ink-muted">
        {copy["dash.tasks.title"]}
      </h2>
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
        {tasks.map((task) => (
          <li key={task.id} className="flex flex-col gap-1 px-4 py-3">
            <Link href={task.href} className="text-body text-ink underline underline-offset-2">
              {task.title}
            </Link>
            {task.detail ? <p className="text-caption text-ink-muted">{task.detail}</p> : null}
            {task.dueOn ? <p className="text-caption text-ink-soft">{dueLabel(task.dueOn, todayIso)}</p> : null}
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <p className="flex items-center gap-2 text-caption text-ink-muted">
          <span>{fillCopy(copy["dash.tasks.more"], { n: hidden })}</span>
          <Link href={allHref} className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">
            {copy["dash.tasks.all"]}
          </Link>
        </p>
      ) : null}
    </section>
  );
}
