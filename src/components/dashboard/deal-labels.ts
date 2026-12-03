import { DASHBOARD_COPY as copy } from "@/components/copy/dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatDay } from "@/components/offers/format-day";
import type { StatusTone } from "@/components/status/status-tones";
import { daysUntil } from "./day-math";
import type { DealRow, Role } from "./deal-types";
import { waitingFor } from "./deal-owner";

export function stateLabel(row: DealRow, role: Role): string {
  if (row.kind === "application") {
    if (row.status === "declined" && role === "creator") return copy["dash.app.declined.creator"];
    return copy[`dash.app.${row.status}`];
  }
  return copy[`dash.deal.${row.status}`];
}

// Status colours are reserved for money and verification (AGENTS.md section 8): a dispute, and money marked paid but not yet confirmed.
export function stateTone(row: DealRow): StatusTone | null {
  if (row.kind !== "deal") return null;
  if (row.status === "disputed") return "disputed";
  if (row.status === "paid_marked") return "provisional";
  return null;
}

export function waitingLabel(role: Role, row: DealRow): string | null {
  const waiting = waitingFor(role, row);
  if (waiting.kind === "none") return null;
  if (waiting.kind === "you") return copy["dash.wait.you"];
  return fillCopy(copy["dash.wait.them"], { name: row.counterpart });
}

export function dueLabel(dueOn: string, todayIso: string): string {
  const days = daysUntil(todayIso, dueOn);
  if (days === null) return fillCopy(copy["dash.due.date"], { date: dueOn });
  if (days < 0) return fillCopy(copy["dash.due.overdue"], { date: formatDay(dueOn) });
  if (days === 0) return copy["dash.due.today"];
  if (days === 1) return copy["dash.due.tomorrow"];
  return fillCopy(copy["dash.due.date"], { date: formatDay(dueOn) });
}
