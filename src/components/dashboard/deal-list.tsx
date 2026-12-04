import Link from "next/link";
import { DASHBOARD_COPY as copy } from "@/components/copy/dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { Money } from "@/components/kit/money";
import { StatusBadge } from "@/components/kit/status-badge";
import { formatDay } from "@/components/offers/format-day";
import { dueLabel, stateLabel, stateTone, waitingLabel } from "./deal-labels";
import type { DealRow, Role } from "./deal-types";

type DealListProps = {
  rows: readonly DealRow[];
  role: Role;
  todayIso: string;
};

// Applications and deals as one list (FES-001 section 12.1, Deals tab). Who has the next move is always visible.
export function DealList({ rows, role, todayIso }: DealListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const tone = stateTone(row);
        const waiting = waitingLabel(role, row);
        return (
          <li key={row.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <Link href={row.href} className="text-body text-ink underline underline-offset-2">
                  {row.offerTitle}
                </Link>
                <p className="text-caption text-ink-muted">{row.counterpart}</p>
              </div>
              <Money cents={row.payCents} />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {tone ? (
                <StatusBadge tone={tone} label={stateLabel(row, role)} />
              ) : (
                <span className="text-label text-ink">{stateLabel(row, role)}</span>
              )}
              {waiting ? <span className="text-caption text-ink-soft">{waiting}</span> : null}
            </div>
            <p className="text-caption text-ink-muted">
              {row.dueOn ? `${dueLabel(row.dueOn, todayIso)} · ` : ""}
              {fillCopy(copy["dash.updated"], { date: formatDay(row.updatedOn) })}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
