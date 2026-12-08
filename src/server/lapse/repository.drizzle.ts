import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import type { FindLapseCandidates, LapseCandidate, LapseDeal, LapseRepository } from "@/server/lapse/repository";

// The only module that writes the SQL of the deal-lapse step. The write is ONE statement: it locks
// the deal row (FOR UPDATE SKIP LOCKED), moves it only while it is still in `from` and every
// deliverable is still lapsed or cancelled (and there is at least one), and inserts the audit row
// from the moved row. A second or an overlapping tick finds nothing to move and writes nothing.

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

const list = (values: readonly string[]) => sql.join(values.map((value) => sql`${value}`), sql`, `);

export function createDrizzleLapseRepository(db: Database): LapseRepository {
  return {
    async findCandidates(query: FindLapseCandidates): Promise<LapseCandidate[]> {
      if (query.lapsedOrCancelled.length === 0) return [];
      const result = await db.execute(sql`
        select dl.id, dl.status,
               (select coalesce(jsonb_agg(jsonb_build_object('status', d.status) order by d.seq), '[]'::jsonb)
                  from deliverables d where d.deal_id = dl.id) as deliverables
        from deals dl
        where dl.status = ${query.status}
          and exists (select 1 from deliverables d where d.deal_id = dl.id)
          and not exists (select 1 from deliverables d where d.deal_id = dl.id and d.status not in (${list(query.lapsedOrCancelled)}))
        order by dl.accepted_at, dl.id
        limit ${query.limit}
      `);
      return rowsOf(result).map((row) => ({
        dealId: String(row.id),
        status: String(row.status),
        deliverables: (row.deliverables as { status: string }[]).map((item) => ({ status: item.status })),
      }));
    },

    async lapse(change: LapseDeal): Promise<boolean> {
      if (change.lapsedOrCancelled.length === 0) return false;
      const result = await db.execute(sql`
        with target as (
          select id from deals
          where id = ${change.dealId}::uuid and status = ${change.from}
            and exists (select 1 from deliverables d where d.deal_id = deals.id)
            and not exists (select 1 from deliverables d where d.deal_id = deals.id and d.status not in (${list(change.lapsedOrCancelled)}))
          for update skip locked
        ),
        moved as (
          update deals set status = ${change.to}
          from target
          where deals.id = target.id and deals.status = ${change.from}
          returning deals.id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deal.transition', 'deal', moved.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text, 'event', ${change.event}::text),
                 ${change.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },
  };
}
