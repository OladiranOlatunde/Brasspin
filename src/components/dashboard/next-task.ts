import { DASHBOARD_LIMITS } from "./dashboard-limits";
import { daysUntil } from "./day-math";

// "money" is anything that changes what someone is paid or owed. "applicant" is a new application to answer.
export type TaskKind = "money" | "applicant" | "other";

export type DashTask = {
  id: string;
  kind: TaskKind;
  title: string;
  detail?: string;
  dueOn?: string; // YYYY-MM-DD
  href: string;
  actionLabel: string;
};

export type TaskSplit = {
  next: DashTask | null;
  others: readonly DashTask[];
  hidden: number;
};

const NO_DUE_DATE = Number.POSITIVE_INFINITY;

function isUrgent(task: DashTask, todayIso: string): boolean {
  if (task.dueOn === undefined) return false;
  const days = daysUntil(todayIso, task.dueOn);
  return days !== null && days <= DASHBOARD_LIMITS.URGENT_WINDOW_DAYS;
}

// FES-001 section 12.4: money-affecting, then a deadline within 48 h, then new applicants, then the rest.
function rank(task: DashTask, todayIso: string): number {
  if (task.kind === "money") return 0;
  if (isUrgent(task, todayIso)) return 1;
  if (task.kind === "applicant") return 2;
  return 3;
}

function dueSort(task: DashTask, todayIso: string): number {
  if (task.dueOn === undefined) return NO_DUE_DATE;
  return daysUntil(todayIso, task.dueOn) ?? NO_DUE_DATE;
}

// Pure and deterministic: the same tasks and date always give the same order. Ties go to the earlier date, then the id.
export function rankTasks(tasks: readonly DashTask[], todayIso: string): DashTask[] {
  return [...tasks].sort(
    (a, b) =>
      rank(a, todayIso) - rank(b, todayIso) ||
      dueSort(a, todayIso) - dueSort(b, todayIso) ||
      a.id.localeCompare(b.id),
  );
}

export function splitTasks(tasks: readonly DashTask[], todayIso: string): TaskSplit {
  const ranked = rankTasks(tasks, todayIso);
  const others = ranked.slice(1, 1 + DASHBOARD_LIMITS.OTHER_TASKS_MAX);
  return { next: ranked[0] ?? null, others, hidden: Math.max(0, ranked.length - 1 - others.length) };
}
