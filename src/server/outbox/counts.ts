import { sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { utcDayStart } from "@/server/outbox/backoff";

// What the founder or operator sees about the email outbox: how much is waiting, how much is held
// back for tomorrow, how many went out today against the daily cap, and what failed and why.
// Counts only; no addresses, payloads or tokens.

export type OutboxCounts = {
  // Queued and due now (INV-08 watches the ones older than an hour).
  queued_due: number;
  // Queued with send_after in the future: waiting for a retry or deferred to the next UTC day.
  queued_later: number;
  sent_today: number;
  daily_cap: number;
  remaining_today: number;
  sent_total: number;
  failed: number;
  suppressed: number;
  // failure_class -> rows, over failed, suppressed and retrying rows.
  by_failure_class: Record<string, number>;
  // The oldest send_after among due queued rows, or null.
  oldest_due_at: string | null;
};

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

export async function getOutboxCounts(db: Database, now: Date, dailyCap: number): Promise<OutboxCounts> {
  const nowIso = now.toISOString();
  const [totals] = rowsOf(
    await db.execute(sql`
      select
        count(*) filter (where status = 'queued' and send_after <= ${nowIso}::timestamptz)::int as queued_due,
        count(*) filter (where status = 'queued' and send_after > ${nowIso}::timestamptz)::int as queued_later,
        count(*) filter (where status = 'sent' and sent_at >= ${utcDayStart(now).toISOString()}::timestamptz)::int as sent_today,
        count(*) filter (where status = 'sent')::int as sent_total,
        count(*) filter (where status = 'failed')::int as failed,
        count(*) filter (where status = 'suppressed')::int as suppressed,
        min(send_after) filter (where status = 'queued' and send_after <= ${nowIso}::timestamptz) as oldest_due_at
      from notifications_outbox
    `),
  );
  const classes = rowsOf(
    await db.execute(sql`
      select failure_class, count(*)::int as n from notifications_outbox
      where failure_class is not null group by failure_class order by failure_class
    `),
  );
  const sentToday = Number(totals?.sent_today ?? 0);
  const oldest = totals?.oldest_due_at;
  return {
    queued_due: Number(totals?.queued_due ?? 0),
    queued_later: Number(totals?.queued_later ?? 0),
    sent_today: sentToday,
    daily_cap: dailyCap,
    remaining_today: Math.max(0, dailyCap - sentToday),
    sent_total: Number(totals?.sent_total ?? 0),
    failed: Number(totals?.failed ?? 0),
    suppressed: Number(totals?.suppressed ?? 0),
    by_failure_class: Object.fromEntries(classes.map((row) => [String(row.failure_class), Number(row.n)])),
    oldest_due_at: oldest === null || oldest === undefined ? null : new Date(oldest as string | Date).toISOString(),
  };
}
