import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import type { FindCandidates, MeasuringCandidate, MeasuringRepository, StartMeasuring } from "@/server/measuring/repository";

// The only module that writes the SQL of the start-measuring step. The write is ONE statement: it
// locks the deal row (FOR UPDATE SKIP LOCKED), moves it only while it is still in `from` and every
// deliverable is still terminal, and inserts the audit row from the moved row. A second or an
// overlapping tick finds nothing to move and writes nothing.

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

const list = (values: readonly string[]) => sql.join(values.map((value) => sql`${value}`), sql`, `);

export function createDrizzleMeasuringRepository(db: Database): MeasuringRepository {
  return {
    async findCandidates(query: FindCandidates): Promise<MeasuringCandidate[]> {
      if (query.terminalStatuses.length === 0) return [];
      const result = await db.execute(sql`
        select dl.id, dl.status, dl.measurement_days,
               (select coalesce(jsonb_agg(jsonb_build_object('status', d.status, 'first_posted_at', d.first_posted_at) order by d.seq), '[]'::jsonb)
                  from deliverables d where d.deal_id = dl.id) as deliverables
        from deals dl
        where dl.status = ${query.status}
          and exists (select 1 from deliverables d where d.deal_id = dl.id)
          and not exists (select 1 from deliverables d where d.deal_id = dl.id and d.status not in (${list(query.terminalStatuses)}))
        order by dl.accepted_at, dl.id
        limit ${query.limit}
      `);
      return rowsOf(result).map((row) => ({
        dealId: String(row.id),
        status: String(row.status),
        measurementDays: Number(row.measurement_days),
        deliverables: (row.deliverables as { status: string; first_posted_at: string | null }[]).map((item) => ({
          status: item.status,
          firstPostedAt: item.first_posted_at === null ? null : new Date(item.first_posted_at),
        })),
      }));
    },

    async start(change: StartMeasuring): Promise<boolean> {
      const settleAfter = change.settleAfter.toISOString();
      const result = await db.execute(sql`
        with target as (
          select id from deals
          where id = ${change.dealId}::uuid and status = ${change.from}
            and exists (select 1 from deliverables d where d.deal_id = deals.id)
            and not exists (select 1 from deliverables d where d.deal_id = deals.id and d.status not in (${list(change.terminalStatuses)}))
          for update skip locked
        ),
        moved as (
          update deals set status = ${change.to}, settle_after = ${settleAfter}::timestamptz
          from target
          where deals.id = target.id and deals.status = ${change.from}
          returning deals.id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deal.transition', 'deal', moved.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text, 'event', 'deliverables_finished', 'settle_after', ${settleAfter}::text),
                 ${change.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },
  };
}
