import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { creators, deals, deliverables, offers, startups } from "@/db/schema";
import { uniqueViolationOf } from "@/server/offers/repository.drizzle";
import type {
  DeliverableChange,
  DeliverableContext,
  DeliverableRepository,
  SilenceChange,
} from "@/server/deliverables/repository";

// The only module that writes SQL for deliverables. Each change is one statement, so it is atomic
// on the neon-http driver, which has no interactive transactions.

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

const iso = (value: Date | undefined) => (value ? value.toISOString() : null);

export function createDrizzleDeliverableRepository(db: Database): DeliverableRepository {
  return {
    async findDeliverable(deliverableId: string): Promise<DeliverableContext | null> {
      const rows = await db
        .select({
          deliverableId: deliverables.id,
          dealId: deliverables.dealId,
          status: deliverables.status,
          dueAt: deliverables.dueAt,
          draftUrl: deliverables.draftUrl,
          firstPostedAt: deliverables.firstPostedAt,
          fixRequestedAt: deliverables.fixRequestedAt,
          dealStatus: deals.status,
          creatorUserId: creators.userId,
          founderUserId: startups.ownerUserId,
          requireDraftLink: offers.requireDraftLink,
          disclosureRequired: offers.disclosureRequired,
          offerPlatforms: offers.platforms,
        })
        .from(deliverables)
        .innerJoin(deals, eq(deliverables.dealId, deals.id))
        .innerJoin(offers, eq(deals.offerId, offers.id))
        .innerJoin(startups, eq(deals.startupId, startups.id))
        .innerJoin(creators, eq(deals.creatorId, creators.id))
        .where(eq(deliverables.id, deliverableId))
        .limit(1);
      return rows[0] ?? null;
    },

    // The deliverable UPDATE is the gate: its WHERE holds the status and the deal's status, and
    // the post and audit inserts read only the row it changed, so a lost race writes nothing.
    async applyChange(change: DeliverableChange): Promise<boolean> {
      const post = change.post;
      // A resubmission of a URL already logged moves its time forward. Any other repeat must raise
      // the unique violation: an `on conflict ... where false` would skip the row silently and
      // still write the status move and the audit row.
      const refresh = post?.refreshIfExists
        ? sql`on conflict (deliverable_id, url) do update set posted_at = excluded.posted_at, disclosure_attested = excluded.disclosure_attested`
        : sql``;
      try {
        const result = await db.execute(sql`
          with moved as (
            update deliverables d set
              status = ${change.to},
              draft_url = coalesce(${change.draftUrl ?? null}::text, d.draft_url),
              first_posted_at = coalesce(d.first_posted_at, ${iso(change.firstPostedAt)}::timestamptz),
              approved_at = coalesce(${iso(change.approvedAt)}::timestamptz, d.approved_at),
              fix_requested_at = coalesce(${iso(change.fixRequestedAt)}::timestamptz, d.fix_requested_at)
            from deals dl
            where d.id = ${change.deliverableId}::uuid
              and d.status = ${change.from}
              and dl.id = d.deal_id
              and dl.status = ${change.dealStatus}
            returning d.id
          ),
          new_post as (
            insert into deliverable_posts (id, deliverable_id, platform, url, posted_at, disclosure_attested, owner_verified)
            select ${post?.id ?? null}::uuid, moved.id, ${post?.platform ?? null}, ${post?.url ?? null},
                   ${iso(post?.postedAt)}::timestamptz, ${post?.disclosureAttested ?? null}::boolean, ${post?.ownerVerified ?? null}::boolean
            from moved
            where ${post !== undefined}::boolean
            ${refresh}
            returning id
          ),
          log as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${change.audit.actorUserId}::uuid, ${change.audit.actorKind}, ${change.audit.action}, 'deliverable', moved.id,
                   jsonb_build_object('status', ${change.from}::text),
                   jsonb_build_object('status', ${change.to}::text) || ${JSON.stringify(change.audit.detail)}::jsonb,
                   ${change.audit.requestId}
            from moved
          )
          select id from moved
        `);
        return rowsOf(result).length > 0;
      } catch (error) {
        throw uniqueViolationOf(error) ?? error;
      }
    },

    async approveOnSilence(change: SilenceChange): Promise<string[]> {
      // The silence clock is the newest post's posted_at: a resubmission moves it forward.
      const result = await db.execute(sql`
        with due as (
          select d.id from deliverables d join deals dl on dl.id = d.deal_id
          where d.status = ${change.from} and dl.status = ${change.dealStatus}
            and (select max(p.posted_at) from deliverable_posts p where p.deliverable_id = d.id) <= ${change.cutoff.toISOString()}::timestamptz
          order by d.due_at
          limit ${change.limit}
          for update of d skip locked
        ),
        moved as (
          update deliverables d set status = ${change.to}, approved_at = ${change.now.toISOString()}::timestamptz
          from due where d.id = due.id and d.status = ${change.from}
          returning d.id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deliverable.approve_on_silence', 'deliverable', moved.id,
                 jsonb_build_object('status', ${change.from}::text), jsonb_build_object('status', ${change.to}::text), ${change.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).map((row) => String(row.id));
    },

    async rejectOnSilence(change: SilenceChange): Promise<string[]> {
      const result = await db.execute(sql`
        with due as (
          select d.id from deliverables d join deals dl on dl.id = d.deal_id
          where d.status = ${change.from} and dl.status = ${change.dealStatus}
            and d.fix_requested_at <= ${change.cutoff.toISOString()}::timestamptz
          order by d.fix_requested_at
          limit ${change.limit}
          for update of d skip locked
        ),
        moved as (
          update deliverables d set status = ${change.to}
          from due where d.id = due.id and d.status = ${change.from}
          returning d.id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deliverable.reject_on_silence', 'deliverable', moved.id,
                 jsonb_build_object('status', ${change.from}::text), jsonb_build_object('status', ${change.to}::text), ${change.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).map((row) => String(row.id));
    },
  };
}
