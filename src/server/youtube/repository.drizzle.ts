import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import type { DuePost, DueQuery, LiveCheckRecord, LiveCheckRepository } from "@/server/youtube/repository";

// A check is recorded on the post itself (live_checked_at, live_status; migration 0008) and as an
// audit row. A post found live is never listed again; any other result is listed again once
// live_checked_at is older than the recheck cutoff.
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
          and p.live_status is distinct from 'live'
          and (p.live_checked_at is null or p.live_checked_at <= ${query.recheckBefore.toISOString()}::timestamptz)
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
      const status = record.live === true ? "live" : record.live === false ? "not_live" : "unknown";
      const after = JSON.stringify({
        post_id: record.postId,
        video_id: record.videoId === "" ? null : record.videoId,
        live: record.live,
        disclosure_found: record.disclosureFound,
        live_status: status,
        reason: record.reason,
      });
      await db.execute(sql`
        with kept as (
          update deliverable_posts set
            platform_post_id = coalesce(platform_post_id, nullif(${record.videoId}, '')),
            live_checked_at = ${record.checkedAt.toISOString()}::timestamptz,
            live_status = ${status}
          where id = ${record.postId}::uuid
          returning id
        )
        insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
        values (null, 'system', ${LIVE_CHECK_ACTION}, 'deliverable', ${record.deliverableId}::uuid, null, ${after}::jsonb, ${record.requestId})
      `);
    },
  };
}
