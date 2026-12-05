import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import type { DuePost, DueQuery, LiveCheckRecord, LiveCheckRepository } from "@/server/youtube/repository";

// The audit row is the record of a check: no column on the post holds it (a column for "checked
// at" and the verdict would be a data-model change, listed as a gap for the founder).
export const LIVE_CHECK_ACTION = "deliverable.post_live_checked";

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

export function createDrizzleLiveCheckRepository(db: Database): LiveCheckRepository {
  return {
    async listDue(query: DueQuery): Promise<DuePost[]> {
      const statuses = sql.join(query.deliverableStatuses.map((status) => sql`${status}`), sql`, `);
      const result = await db.execute(sql`
        select p.id as post_id, p.deliverable_id, p.url, o.disclosure_required
        from deliverable_posts p
        join deliverables d on d.id = p.deliverable_id
        join deals dl on dl.id = d.deal_id
        join offers o on o.id = dl.offer_id
        where p.platform = 'youtube'
          and d.status in (${statuses})
          and dl.status = ${query.dealStatus}
          and p.posted_at >= ${query.postedSince.toISOString()}::timestamptz
          and not exists (
            select 1 from audit_log a
            where a.entity_type = 'deliverable' and a.entity_id = p.deliverable_id and a.action = ${LIVE_CHECK_ACTION}
              and a.after->>'post_id' = p.id::text
              and (a.after->>'live' = 'true' or a.created_at > ${query.recheckBefore.toISOString()}::timestamptz)
          )
        order by p.posted_at
        limit ${query.limit}
      `);
      return rowsOf(result).map((row) => ({
        postId: String(row.post_id),
        deliverableId: String(row.deliverable_id),
        url: String(row.url),
        disclosureRequired: Boolean(row.disclosure_required),
      }));
    },

    async record(record: LiveCheckRecord): Promise<void> {
      const after = JSON.stringify({
        post_id: record.postId,
        video_id: record.videoId === "" ? null : record.videoId,
        live: record.live,
        disclosure_found: record.disclosureFound,
        reason: record.reason,
      });
      await db.execute(sql`
        with kept as (
          update deliverable_posts set platform_post_id = ${record.videoId}
          where id = ${record.postId}::uuid and platform_post_id is null and ${record.videoId} <> ''
          returning id
        )
        insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
        values (null, 'system', ${LIVE_CHECK_ACTION}, 'deliverable', ${record.deliverableId}::uuid, null, ${after}::jsonb, ${record.requestId})
      `);
    },
  };
}
