import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { creators, deals, startups } from "@/db/schema";
import { loadReceiptBasis, markedPaidStillFor, receiptCte } from "@/server/receipts/sql";
import type {
  AcknowledgementRepository,
  DealForAcknowledgement,
  ElapseChange,
  ResolveChange,
} from "@/server/acknowledgement/repository";

// The only module that writes SQL for acknowledge, dispute and the 7-day silence. Each change is
// one statement (data-modifying CTEs), so it is atomic on the neon-http driver. The deal UPDATE is
// the gate: its WHERE holds the status and the window, so two requests for the same deal cannot
// both win (the second waits on the row lock, then finds the status changed).

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

const iso = (date: Date) => date.toISOString();

// The newest founder_marked_paid row of a deal: when it was marked paid, and for which statement.
const MARKED_PAID = sql`
  select pc.settlement_id, pc.created_at
  from payment_confirmations pc join settlements s on s.id = pc.settlement_id
  where s.deal_id = d.id and pc.kind = 'founder_marked_paid'
  order by pc.created_at desc, pc.id desc
  limit 1`;

export function createDrizzleAcknowledgementRepository(db: Database): AcknowledgementRepository {
  return {
    async findDealForAcknowledgement(dealId: string): Promise<DealForAcknowledgement | null> {
      const rows = await db
        .select({
          dealId: deals.id,
          status: deals.status,
          creatorUserId: creators.userId,
          founderUserId: startups.ownerUserId,
          paidMarkedAt: sql<Date | null>`(select mp.created_at from deals d, lateral (${MARKED_PAID}) mp where d.id = ${deals.id})`,
          settlementId: sql<string | null>`(select mp.settlement_id from deals d, lateral (${MARKED_PAID}) mp where d.id = ${deals.id})`,
        })
        .from(deals)
        .innerJoin(startups, eq(deals.startupId, startups.id))
        .innerJoin(creators, eq(deals.creatorId, creators.id))
        .where(eq(deals.id, dealId))
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      return { ...row, paidMarkedAt: row.paidMarkedAt === null ? null : new Date(row.paidMarkedAt) };
    },

    findReceiptBasis: (dealId: string) => loadReceiptBasis(db, dealId),

    async resolve(change: ResolveChange): Promise<boolean> {
      const action = change.kind === "creator_acknowledged" ? "deal.acknowledge" : "deal.dispute";
      const result = await db.execute(sql`
        with moved as (
          update deals d set status = ${change.to}
          where d.id = ${change.dealId}::uuid
            and d.status = ${change.from}
            and exists (select 1 from (${MARKED_PAID}) mp where mp.created_at > ${iso(change.cutoff)}::timestamptz)
            and ${change.receipt ? markedPaidStillFor(sql`d.id`, change.receipt) : sql`true`}
          returning d.id
        ),
        confirmation as (
          insert into payment_confirmations (settlement_id, kind, actor_user_id, reason)
          select (select mp.settlement_id from deals d, lateral (${MARKED_PAID}) mp where d.id = moved.id),
                 ${change.kind}, ${change.actorUserId}::uuid, ${change.reason}
          from moved
          returning id, settlement_id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${change.actorUserId}::uuid, 'user', ${action}, 'deal', moved.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text, 'confirmation_id', confirmation.id,
                                    'reason', ${change.reason}::text, 'note', ${change.note}::text),
                 ${change.requestId}
          from moved, confirmation
        ),
        ${change.receipt ? sql`${receiptCte("moved", change.receipt)},` : sql``}
        counted as (
          insert into reliability_events (subject_type, subject_id, kind, deal_id)
          select 'founder', s.owner_user_id, 'dispute_raised', moved.id
          from moved join deals d on d.id = moved.id join startups s on s.id = d.startup_id
          where ${change.kind} = 'creator_disputed'
        ),
        mail as (
          insert into notifications_outbox (idempotency_key, to_email, template, payload, send_after, status)
          select 'E-18:deal:' || ${change.dealId} || ':' || confirmation.id::text || ':' || r.role,
                 r.email, 'E-18',
                 jsonb_build_object('deal_id', ${change.dealId}::text, 'settlement_id', confirmation.settlement_id,
                                    'confirmation_id', confirmation.id, 'recipient', r.role),
                 ${iso(change.now)}::timestamptz, 'queued'
          from confirmation
          cross join lateral (
            select 'creator'::text as role, cu.email::text as email
              from deals d join creators c on c.id = d.creator_id join users cu on cu.id = c.user_id where d.id = ${change.dealId}::uuid
            union all
            select 'founder', fu.email::text
              from deals d join startups s on s.id = d.startup_id join users fu on fu.id = s.owner_user_id where d.id = ${change.dealId}::uuid
            union all
            select 'support', ${change.notifySupportEmail}::text where ${change.notifySupportEmail}::text is not null
          ) r
          where ${change.kind} = 'creator_disputed'
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },

    async elapse(change: ElapseChange): Promise<string[]> {
      const result = await db.execute(sql`
        with due as (
          select d.id, mp.settlement_id
          from deals d, lateral (${MARKED_PAID}) mp
          where d.status = ${change.from} and mp.created_at <= ${iso(change.cutoff)}::timestamptz
          order by mp.created_at
          limit ${change.limit}
          for update of d skip locked
        ),
        moved as (
          update deals set status = ${change.to}
          from due
          where deals.id = due.id and deals.status = ${change.from}
          returning deals.id, due.settlement_id
        ),
        confirmation as (
          insert into payment_confirmations (settlement_id, kind, actor_user_id)
          select settlement_id, 'auto_unacknowledged', null from moved
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deal.acknowledgement_window_elapsed', 'deal', moved.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text),
                 ${change.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).map((row) => String(row.id));
    },
  };
}
