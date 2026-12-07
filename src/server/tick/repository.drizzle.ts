import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import type { AutoCloseChange, ExpireOffersChange, ExtendOffersChange, TickRepository } from "@/server/tick/repository";

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

const idsOf = (result: unknown): string[] => rowsOf(result).map((row) => String(row.id));

export function createDrizzleTickRepository(db: Database): TickRepository {
  return {
    async autoCloseApplications(change: AutoCloseChange): Promise<string[]> {
      const result = await db.execute(sql`
        with due as (
          select id from applications
          where status = ${change.from} and created_at <= ${change.cutoff.toISOString()}::timestamptz
          order by created_at
          limit ${change.limit}
          for update skip locked
        ),
        closed as (
          update applications a set status = ${change.to}, decided_at = ${change.now.toISOString()}::timestamptz
          from due
          where a.id = due.id and a.status = ${change.from}
          returning a.id, a.offer_id
        ),
        events as (
          insert into reliability_events (subject_type, subject_id, kind)
          select 'founder', s.owner_user_id, 'no_response_7d'
          from closed c join offers o on o.id = c.offer_id join startups s on s.id = o.startup_id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'application.transition', 'application', closed.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text),
                 ${change.requestId}
          from closed
        )
        select id from closed
      `);
      return idsOf(result);
    },

    async expireOffers(change: ExpireOffersChange): Promise<string[]> {
      const result = await db.execute(sql`
        with due as (
          select o.id, o.status from offers o
          where o.status in (${sql.join(change.from.map((status) => sql`${status}`), sql`, `)})
            and o.listing_ends_at is not null
            and o.listing_ends_at <= ${change.now.toISOString()}::timestamptz
            and (o.extension_used or exists (select 1 from applications a where a.offer_id = o.id))
          order by o.listing_ends_at
          limit ${change.limit}
          for update skip locked
        ),
        expired as (
          update offers o set status = ${change.to}
          from due
          where o.id = due.id and o.status = due.status
          returning o.id, due.status as before_status
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'offer.transition', 'offer', expired.id,
                 jsonb_build_object('status', expired.before_status),
                 jsonb_build_object('status', ${change.to}::text),
                 ${change.requestId}
          from expired
        )
        select id from expired
      `);
      return idsOf(result);
    },

    async extendOffers(change: ExtendOffersChange): Promise<string[]> {
      const result = await db.execute(sql`
        with due as (
          select o.id from offers o
          where o.status = ${change.from}
            and o.listing_ends_at is not null
            and o.listing_ends_at <= ${change.now.toISOString()}::timestamptz
            and not o.extension_used
            and not exists (select 1 from applications a where a.offer_id = o.id)
          order by o.listing_ends_at
          limit ${change.limit}
          for update skip locked
        ),
        extended as (
          update offers o
          set listing_ends_at = o.listing_ends_at + (${change.extendMs}::bigint * interval '1 millisecond'),
              extension_used = true
          from due
          where o.id = due.id and not o.extension_used
          returning o.id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'offer.extend', 'offer', extended.id,
                 jsonb_build_object('extension_used', false),
                 jsonb_build_object('extension_used', true),
                 ${change.requestId}
          from extended
        )
        select id from extended
      `);
      return idsOf(result);
    },
  };
}
