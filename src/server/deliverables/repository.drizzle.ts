import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { creators, deadlineExtensions, deals, deliverables, offers, startups } from "@/db/schema";
import { uniqueViolationOf } from "@/server/offers/repository.drizzle";
import type {
  AutoGrantChange,
  DeliverableChange,
  DeliverableContext,
  DeliverableRepository,
  ExtensionDecision,
  ExtensionRecord,
  ExtensionRequest,
  SilenceChange,
} from "@/server/deliverables/repository";

// The only module that writes SQL for deliverables. Each change is one statement, so it is atomic
// on its own, with no transaction needed (node-postgres pool, ADR-041).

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

    async findExtension(deliverableId: string): Promise<ExtensionRecord | null> {
      const rows = await db
        .select({
          status: deadlineExtensions.status,
          requestedDays: deadlineExtensions.requestedDays,
          requestedAt: deadlineExtensions.requestedAt,
          decidedAt: deadlineExtensions.decidedAt,
        })
        .from(deadlineExtensions)
        .where(eq(deadlineExtensions.deliverableId, deliverableId))
        .limit(1);
      return rows[0] ?? null;
    },

    // One request per deliverable: the unique key on deliverable_id makes a second insert a no-op.
    async requestExtension(request: ExtensionRequest): Promise<boolean> {
      const eligible = sql.join(request.eligibleStatuses.map((status) => sql`${status}`), sql`, `);
      const result = await db.execute(sql`
        with made as (
          insert into deadline_extensions (id, deliverable_id, requested_days, status, requested_at)
          select ${request.extensionId}::uuid, d.id, ${request.days}::smallint, 'requested', ${request.now.toISOString()}::timestamptz
          from deliverables d join deals dl on dl.id = d.deal_id
          where d.id = ${request.deliverableId}::uuid
            and d.status in (${eligible})
            and dl.status = ${request.dealStatus}
            and d.due_at > ${request.now.toISOString()}::timestamptz
          on conflict (deliverable_id) do nothing
          returning deliverable_id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${request.actorUserId}::uuid, 'user', 'deliverable.extension_requested', 'deliverable', made.deliverable_id,
                 '{}'::jsonb, jsonb_build_object('requested_days', ${request.days}::int), ${request.requestId}
          from made
        )
        select deliverable_id from made
      `);
      return rowsOf(result).length > 0;
    },

    async decideExtension(decision: ExtensionDecision): Promise<Date | null> {
      const result = await db.execute(sql`
        with decided as (
          update deadline_extensions e set status = ${decision.to}, decided_at = ${decision.now.toISOString()}::timestamptz
          from deliverables d join deals dl on dl.id = d.deal_id
          where e.deliverable_id = ${decision.deliverableId}::uuid
            and e.status = ${decision.from}
            and d.id = e.deliverable_id
            and dl.status = ${decision.dealStatus}
          returning e.deliverable_id
        ),
        moved as (
          update deliverables d set due_at = d.due_at + make_interval(days => ${decision.grantDays}::int)
          from decided where d.id = decided.deliverable_id
          returning d.id, d.due_at
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${decision.actorUserId}::uuid, 'user', 'deliverable.extension_' || ${decision.to}::text, 'deliverable', moved.id,
                 jsonb_build_object('extension_status', ${decision.from}::text),
                 jsonb_build_object('extension_status', ${decision.to}::text, 'granted_days', ${decision.grantDays}::int), ${decision.requestId}
          from moved
        )
        select due_at from moved
      `);
      const row = rowsOf(result)[0];
      return row ? new Date(String(row.due_at)) : null;
    },

    async autoGrantExtensions(change: AutoGrantChange): Promise<string[]> {
      const result = await db.execute(sql`
        with due as (
          select e.id, e.deliverable_id, least(e.requested_days, ${change.maxDays}::int) as days
          from deadline_extensions e
          join deliverables d on d.id = e.deliverable_id
          join deals dl on dl.id = d.deal_id
          where e.status = ${change.from}
            and e.requested_at <= ${change.cutoff.toISOString()}::timestamptz
            and dl.status = ${change.dealStatus}
          order by e.requested_at
          limit ${change.limit}
          for update of e skip locked
        ),
        decided as (
          update deadline_extensions e set status = ${change.to}, decided_at = ${change.now.toISOString()}::timestamptz
          from due where e.id = due.id and e.status = ${change.from}
          returning due.deliverable_id, due.days
        ),
        moved as (
          update deliverables d set due_at = d.due_at + make_interval(days => decided.days)
          from decided where d.id = decided.deliverable_id
          returning d.id, decided.days
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deliverable.extension_auto_granted', 'deliverable', moved.id,
                 jsonb_build_object('extension_status', ${change.from}::text),
                 jsonb_build_object('extension_status', ${change.to}::text, 'granted_days', moved.days), ${change.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).map((row) => String(row.id));
    },
  };
}
