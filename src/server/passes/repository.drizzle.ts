import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { passes, startups } from "@/db/schema";
import type { PassKind, PassStatus } from "@/server/domain/enums";
import { uniqueViolationOf } from "@/server/offers/repository.drizzle";
import type {
  ActivateOutcome,
  Audit,
  CompGrant,
  CompOutcome,
  EntitlementSnapshot,
  NewPass,
  NewPassOutcome,
  PassRepository,
  PassRow,
  PaymentFacts,
  PublishBinding,
  RefundFacts,
  WebhookEventStatus,
} from "@/server/passes/repository";

// The only module that writes SQL for passes. Each change is one statement, so it is atomic on its
// own (node-postgres pool, ADR-041). Statuses that mean "paid and usable" are named in the service; the literals in
// the SQL below are the pass lifecycle of ADR-035 (pending_payment, active, failed, ended, refunded),
// which has no state machine file because a pass has no actor-driven transitions.

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);
const iso = (value: Date) => value.toISOString();
const isoOrNull = (value: Date | null) => (value === null ? null : value.toISOString());

type Executor = Pick<Database, "execute">;

// Deals held under an annual pass: the startup's deals made in the pass window that have not given their slot back,
// plus its invites that wait for an answer (each will become a deal). Shared by the pre-check and the locked check.
export async function countAnnualDealsOn(
  executor: Executor,
  { startupId, from, to, freeingStatuses }: { startupId: string; from: Date; to: Date; freeingStatuses: readonly string[] },
): Promise<number> {
  const result = await executor.execute(sql`
    select
      (select count(*) from deals
        where startup_id = ${startupId}::uuid and created_at >= ${iso(from)}::timestamptz and created_at <= ${iso(to)}::timestamptz
          and status <> all(${sql.raw(`array[${freeingStatuses.map((s) => `'${s.replace(/'/g, "''")}'`).join(",")}]::text[]`)}))
      +
      (select count(*) from deal_invites
        where startup_id = ${startupId}::uuid and status = 'pending' and created_at >= ${iso(from)}::timestamptz) as n
  `);
  return Number(rowsOf(result)[0]?.n ?? 0);
}

// Inside a transaction: takes a per-startup transaction lock, then counts. Two simultaneous requests for the same
// startup are serialised here, so the second sees the first one's committed invite and cannot pass the limit.
export async function dealCapHasRoom(
  tx: Executor,
  cap: { startupId: string; from: Date; to: Date; limit: number; freeingStatuses: readonly string[] },
): Promise<boolean> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"pass-deal-cap:" + cap.startupId}, 0))`);
  return (await countAnnualDealsOn(tx, cap)) < cap.limit;
}

const toRow =(r: typeof passes.$inferSelect): PassRow => ({
  id: r.id,
  startupId: r.startupId,
  kind: r.kind as PassKind,
  status: r.status as PassStatus,
  amountCents: r.amountCents,
  dealLimit: r.dealLimit,
  offerId: r.offerId,
  foundingSeatNumber: r.foundingSeatNumber,
  startsAt: r.startsAt,
  endsAt: r.endsAt,
  reservedUntil: r.reservedUntil,
  polarCheckoutId: r.polarCheckoutId,
  polarOrderId: r.polarOrderId,
  paidAt: r.paidAt,
  refundedAt: r.refundedAt,
  createdAt: r.createdAt,
});

const auditRow = (audit: Audit, action: string, entityId: unknown, before: unknown, after: unknown) => sql`
  insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
  values (${audit.actorUserId}::uuid, ${audit.actorKind === "user" ? "user" : "system"}, ${action}, 'pass', ${entityId}::uuid,
          ${before === null ? null : JSON.stringify(before)}::jsonb, ${JSON.stringify(after)}::jsonb, ${audit.requestId})
`;

export function createDrizzlePassRepository(db: Database): PassRepository {
  const find = async (id: string): Promise<PassRow | null> => {
    const rows = await db.select().from(passes).where(eq(passes.id, id)).limit(1);
    return rows[0] ? toRow(rows[0]) : null;
  };

  return {
    async findStartupIdByOwner(userId) {
      const rows = await db.select({ id: startups.id }).from(startups).where(eq(startups.ownerUserId, userId)).limit(1);
      return rows[0]?.id ?? null;
    },

    async listPasses(startupId) {
      const rows = await db.select().from(passes).where(eq(passes.startupId, startupId)).orderBy(sql`${passes.createdAt} desc`);
      return rows.map(toRow);
    },

    findPass: find,

    // Seats in use: every pass that still holds a number. Ended passes keep theirs (the first 20 founders
    // stay the first 20); refunded and failed passes give it back.
    async seatsLeft(seats) {
      const result = await db.execute(sql`select count(*)::int as n from passes where founding_seat_number is not null`);
      const used = Number(rowsOf(result)[0]?.n ?? 0);
      return Math.max(0, seats - used);
    },

    async releaseExpiredHolds(now) {
      const result = await db.execute(sql`
        with freed as (
          update passes set status = 'failed', founding_seat_number = null
          where kind = 'founding_annual' and status = 'pending_payment'
            and reserved_until is not null and reserved_until <= ${iso(now)}::timestamptz
          returning id
        ), logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'pass.hold_expired', 'pass', freed.id, null, '{"status":"failed"}'::jsonb, 'seat-hold'
          from freed
        )
        select id from freed
      `);
      return rowsOf(result).length;
    },

    async createPass(input: NewPass): Promise<NewPassOutcome> {
      const annual = input.kind === "founding_annual";
      try {
        const result = await db.execute(sql`
          with seat as (
            select n from generate_series(1, ${input.seats ?? 0}::int) as n
            where ${annual}::boolean and not exists (select 1 from passes where founding_seat_number = n)
            order by n limit 1
          ), made as (
            insert into passes (id, startup_id, kind, status, amount_cents, currency, deal_limit, founding_seat_number, reserved_until, created_at)
            select ${input.id}::uuid, ${input.startupId}::uuid, ${input.kind}, 'pending_payment', ${input.amountCents}::int, 'USD',
                   ${input.dealLimit}::smallint, (select n from seat), ${isoOrNull(input.reservedUntil)}::timestamptz, ${iso(input.now)}::timestamptz
            where not ${annual}::boolean or exists (select 1 from seat)
            returning id
          ), logged as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${input.audit.actorUserId}::uuid, 'user', ${input.audit.action}, 'pass', made.id, null,
                   ${JSON.stringify({ kind: input.kind, status: "pending_payment", amount_cents: input.amountCents })}::jsonb, ${input.audit.requestId}
            from made
          )
          select id from made
        `);
        if (rowsOf(result).length > 0) return "created";
        return annual ? "seats_taken" : "created";
      } catch (error) {
        const violation = uniqueViolationOf(error);
        if (!violation) throw error;
        return violation.constraint.includes("one_open_annual") ? "already_open" : "seat_race";
      }
    },

    async grantComp(input: CompGrant): Promise<CompOutcome> {
      const annual = input.kind === "founding_annual";
      try {
        // One transaction under a lock, so simultaneous grants are counted one after the other and the cap holds.
        // The count is of every pass ever given for nothing (amount 0), whatever its status today.
        return await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('pass-comp-cap', 0))`);
        const given = rowsOf(await tx.execute(sql`select count(*)::int as n from passes where amount_cents = 0`))[0]?.n;
        if (Number(given ?? 0) >= input.maxComp) return "comp_cap_reached" as const;
        const result = await tx.execute(sql`
          with seat as (
            select n from generate_series(1, ${input.seats ?? 0}::int) as n
            where ${annual}::boolean and not exists (select 1 from passes where founding_seat_number = n)
            order by n limit 1
          ), made as (
            insert into passes (id, startup_id, kind, status, amount_cents, currency, deal_limit, founding_seat_number, starts_at, ends_at, paid_at, created_at)
            select ${input.id}::uuid, ${input.startupId}::uuid, ${input.kind}, 'active', 0, 'USD', ${input.dealLimit}::smallint,
                   (select n from seat), case when ${annual}::boolean then ${iso(input.now)}::timestamptz end, ${isoOrNull(input.endsAt)}::timestamptz,
                   ${iso(input.now)}::timestamptz, ${iso(input.now)}::timestamptz
            where not ${annual}::boolean or exists (select 1 from seat)
            returning id, founding_seat_number
          ), founder as (
            update startups set founding_partner_number = made.founding_seat_number
            from made
            where startups.id = ${input.startupId}::uuid and made.founding_seat_number is not null and startups.founding_partner_number is null
            returning startups.id
          ), logged as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select null, 'operator', 'pass.comp_grant', 'pass', made.id, null,
                   jsonb_build_object('status', 'active', 'kind', ${input.kind}::text, 'amount_cents', 0, 'seat', made.founding_seat_number, 'reason', ${input.reason}::text),
                   ${input.requestId}
            from made
          )
          select id from made
        `);
        if (rowsOf(result).length > 0) return "granted" as const;
        return annual ? ("seats_taken" as const) : ("granted" as const);
        });
      } catch (error) {
        const violation = uniqueViolationOf(error);
        if (!violation) throw error;
        return violation.constraint.includes("one_open_annual") ? "already_open" : "seat_race";
      }
    },

    async attachCheckout(passId, checkoutId) {
      const result = await db.execute(sql`
        update passes set polar_checkout_id = ${checkoutId}
        where id = ${passId}::uuid and status = 'pending_payment' and polar_checkout_id is null
        returning id
      `);
      return rowsOf(result).length > 0;
    },

    async failUnpaid(passId, now, audit) {
      const result = await db.execute(sql`
        with failed as (
          update passes set status = 'failed', founding_seat_number = null
          where id = ${passId}::uuid and status = 'pending_payment' and polar_order_id is null
          returning id
        ), logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${audit.actorUserId}::uuid, 'system', 'pass.checkout_failed', 'pass', failed.id, null,
                 ${JSON.stringify({ status: "failed", at: iso(now) })}::jsonb, ${audit.requestId}
          from failed
        )
        select id from failed
      `);
      return rowsOf(result).length > 0;
    },

    async recordEvent({ provider, eventId, payload, now }): Promise<WebhookEventStatus> {
      const inserted = await db.execute(sql`
        insert into webhook_events (provider, event_id, received_at, payload)
        values (${provider}, ${eventId}, ${iso(now)}::timestamptz, ${JSON.stringify(payload)}::jsonb)
        on conflict (provider, event_id) do nothing
        returning id
      `);
      if (rowsOf(inserted).length > 0) return "new";
      const existing = await db.execute(sql`select processed_at from webhook_events where provider = ${provider} and event_id = ${eventId}`);
      return rowsOf(existing)[0]?.processed_at ? "seen_processed" : "seen_unprocessed";
    },

    async markEventProcessed(provider, eventId, now) {
      await db.execute(sql`
        update webhook_events set processed_at = ${iso(now)}::timestamptz
        where provider = ${provider} and event_id = ${eventId} and processed_at is null
      `);
    },

    async findForEvent({ passId, checkoutId, orderId }) {
      const result = await db.execute(sql`
        select id from passes
        where (${passId}::uuid is not null and id = ${passId}::uuid)
           or (${checkoutId}::text is not null and polar_checkout_id = ${checkoutId})
           or (${orderId}::text is not null and polar_order_id = ${orderId})
        order by (id = ${passId}::uuid) desc nulls last
        limit 1
      `);
      const id = rowsOf(result)[0]?.id;
      return id ? find(String(id)) : null;
    },

    // Paid. Out of order is safe: refunded and active passes are not touched; a failed pass (its hold
    // lapsed) is revived only if a seat is still free.
    async activate(pass, facts: PaymentFacts): Promise<ActivateOutcome> {
      const annual = pass.kind === "founding_annual";
      try {
        const result = await db.execute(sql`
          with seat as (
            select coalesce(
              (select founding_seat_number from passes where id = ${pass.id}::uuid),
              (select n from generate_series(1, ${facts.seats}::int) as n
                 where not exists (select 1 from passes where founding_seat_number = n) order by n limit 1)
            ) as n
          ), changed as (
            update passes
            set status = 'active', polar_order_id = ${facts.orderId}, polar_checkout_id = coalesce(polar_checkout_id, ${facts.checkoutId}),
                paid_at = ${iso(facts.now)}::timestamptz,
                starts_at = case when kind = 'founding_annual' then ${iso(facts.now)}::timestamptz end,
                ends_at = ${isoOrNull(facts.endsAt)}::timestamptz,
                reserved_until = null,
                founding_seat_number = case when kind = 'founding_annual' then (select n from seat) end
            where id = ${pass.id}::uuid and status in ('pending_payment', 'failed')
              and (kind <> 'founding_annual' or (select n from seat) is not null)
            returning id, founding_seat_number, startup_id
          ), founder as (
            update startups set founding_partner_number = changed.founding_seat_number
            from changed
            where startups.id = changed.startup_id and changed.founding_seat_number is not null and startups.founding_partner_number is null
            returning startups.id
          ), logged as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select null, 'system', 'pass.grant', 'pass', changed.id, ${JSON.stringify({ status: pass.status })}::jsonb,
                   jsonb_build_object('status', 'active', 'kind', ${pass.kind}::text, 'order_id', ${facts.orderId}::text,
                                      'amount_cents', ${facts.amountCents}::int, 'seat', changed.founding_seat_number),
                   ${facts.audit.requestId}
            from changed
          )
          select id from changed
        `);
        if (rowsOf(result).length > 0) return "activated";
      } catch (error) {
        // Two payments raced for the last seat: the loser has none.
        if (annual && uniqueViolationOf(error)) return "no_seat";
        throw error;
      }
      const current = await find(pass.id);
      if (current?.status === "active") return "already_active";
      return annual && current?.status === "failed" ? "no_seat" : "not_payable";
    },

    async refund(pass, facts: RefundFacts) {
      const result = await db.execute(sql`
        with old_seat as (
          select founding_seat_number as n from passes where id = ${pass.id}::uuid
        ), changed as (
          update passes
          set status = 'refunded', refunded_at = ${iso(facts.now)}::timestamptz, founding_seat_number = null,
              polar_order_id = coalesce(polar_order_id, ${facts.orderId})
          -- Only the order that paid for the pass can take it back; a refunded duplicate payment cannot.
          where id = ${pass.id}::uuid and status <> 'refunded'
            and (polar_order_id is null or polar_order_id = ${facts.orderId})
          returning id, kind, startup_id, offer_id
        ), badge as (
          -- The freed seat can be sold again; the startup must not keep its number.
          update startups set founding_partner_number = null
          from changed
          where startups.id = changed.startup_id
            and startups.founding_partner_number is not null
            and startups.founding_partner_number = (select n from old_seat)
          returning startups.id
        ), paused as (
          update offers set status = ${facts.offerTo}
          from changed
          where offers.status = ${facts.offerFrom}
            and ((changed.kind = 'campaign' and offers.id = changed.offer_id)
              or (changed.kind = 'founding_annual' and offers.startup_id = changed.startup_id
                  and not exists (select 1 from passes other where other.offer_id = offers.id and other.status = 'active')))
          returning offers.id
        ), logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'pass.refunded', 'pass', changed.id, ${JSON.stringify({ status: pass.status })}::jsonb,
                 jsonb_build_object('status', 'refunded', 'offers_paused', (select count(*)::int from paused)), ${facts.audit.requestId}
          from changed
        ), offers_logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'offer.transition', 'offer', paused.id,
                 jsonb_build_object('status', ${facts.offerFrom}::text),
                 jsonb_build_object('status', ${facts.offerTo}::text, 'reason', 'pass_refunded', 'pass_id', ${pass.id}::text), ${facts.audit.requestId}
          from paused
        )
        select id from changed
      `);
      return rowsOf(result).length > 0;
    },

    async recordProblem(pass, action, detail, requestId) {
      await db.execute(auditRow({ actorUserId: null, actorKind: "system", action, requestId }, action, pass.id, null, detail));
    },

    async entitlement(startupId, offerId, now): Promise<EntitlementSnapshot> {
      const result = await db.execute(sql`
        select id from passes
        where startup_id = ${startupId}::uuid and status = 'active'
          and (
            (kind = 'founding_annual' and ends_at > ${iso(now)}::timestamptz)
            or (kind = 'campaign' and (offer_id is null or offer_id = ${offerId}::uuid))
          )
      `);
      const rows = await Promise.all(rowsOf(result).map((r) => find(String(r.id))));
      const found = rows.filter((row): row is PassRow => row !== null);
      return {
        annual: found.find((row) => row.kind === "founding_annual") ?? null,
        unboundCampaign: found.find((row) => row.kind === "campaign" && row.offerId === null) ?? null,
        boundCampaign: found.find((row) => row.kind === "campaign" && row.offerId !== null) ?? null,
      };
    },

    async countAnnualDeals(input): Promise<number> {
      return countAnnualDealsOn(db, input);
    },

    // One statement: bind the Campaign Pass (if any) and publish the draft. The offer is only published
    // when the bind took, so an offer never goes live on a pass somebody else just used.
    async publishUnderPass(input: PublishBinding) {
      const campaign = input.campaignPassId !== null;
      const result = await db.execute(sql`
        with bound as (
          update passes set offer_id = ${input.offerId}::uuid
          where ${campaign}::boolean and id = ${input.campaignPassId}::uuid and kind = 'campaign' and status = 'active' and offer_id is null
            and exists (select 1 from offers where id = ${input.offerId}::uuid and status = ${input.from})
          returning id
        ), updated as (
          update offers set status = ${input.to}, is_founding_listing = false, listing_starts_at = null, listing_ends_at = null
          where id = ${input.offerId}::uuid and status = ${input.from}
            and (not ${campaign}::boolean or exists (select 1 from bound))
          returning id
        ), logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${input.audit.actorUserId}::uuid, 'user', 'offer.transition', 'offer', updated.id,
                 ${JSON.stringify({ status: input.from })}::jsonb,
                 ${JSON.stringify({ status: input.to, pass_id: input.campaignPassId })}::jsonb, ${input.audit.requestId}
          from updated
        )
        select id from updated
      `);
      return rowsOf(result).length > 0;
    },

    async failStalePending({ now, pendingBefore, limit, requestId }) {
      const result = await db.execute(sql`
        with stale as (
          select id from passes
          where status = 'pending_payment' and polar_order_id is null and created_at <= ${iso(pendingBefore)}::timestamptz
          order by created_at limit ${limit}::int for update skip locked
        ), failed as (
          update passes set status = 'failed', founding_seat_number = null
          from stale where passes.id = stale.id returning passes.id
        ), logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'pass.checkout_expired', 'pass', failed.id, '{"status":"pending_payment"}'::jsonb,
                 ${JSON.stringify({ status: "failed", at: iso(now) })}::jsonb, ${requestId}
          from failed
        )
        select id from failed
      `);
      return rowsOf(result).map((r) => String(r.id));
    },

    async endExpired({ now, limit, requestId }) {
      const result = await db.execute(sql`
        with due as (
          select id from passes
          where kind = 'founding_annual' and status = 'active' and ends_at <= ${iso(now)}::timestamptz
          order by ends_at limit ${limit}::int for update skip locked
        ), ended as (
          update passes set status = 'ended' from due where passes.id = due.id returning passes.id
        ), logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'pass.expire', 'pass', ended.id, '{"status":"active"}'::jsonb,
                 ${JSON.stringify({ status: "ended", at: iso(now) })}::jsonb, ${requestId}
          from ended
        )
        select id from ended
      `);
      return rowsOf(result).map((r) => String(r.id));
    },
  };
}
