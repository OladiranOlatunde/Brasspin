import { desc, eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { creators, deals, settlements, startups } from "@/db/schema";
import type { DealForPayment, MarkPaidChange, MarkPaidResult, PaymentRepository } from "@/server/payments/repository";

// The only module that writes SQL for marking a statement paid. The change is one statement, so it
// is atomic on the neon-http driver, which has no interactive transactions.

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

export function createDrizzlePaymentRepository(db: Database): PaymentRepository {
  return {
    async findDealForPayment(dealId: string): Promise<DealForPayment | null> {
      const rows = await db
        .select({
          dealId: deals.id,
          status: deals.status,
          creatorUserId: creators.userId,
          founderUserId: startups.ownerUserId,
        })
        .from(deals)
        .innerJoin(startups, eq(deals.startupId, startups.id))
        .innerJoin(creators, eq(deals.creatorId, creators.id))
        .where(eq(deals.id, dealId))
        .limit(1);
      const deal = rows[0];
      if (!deal) return null;
      const latest = await db
        .select({ id: settlements.id, version: settlements.version, totalCents: settlements.totalCents })
        .from(settlements)
        .where(eq(settlements.dealId, dealId))
        .orderBy(desc(settlements.version))
        .limit(1);
      return {
        ...deal,
        settlementId: latest[0]?.id ?? null,
        settlementVersion: latest[0]?.version ?? null,
        totalCents: latest[0]?.totalCents ?? null,
      };
    },

    // The deal UPDATE is the gate: its WHERE holds the status and requires a statement, and every
    // later step reads only the row it changed, so a lost race writes nothing.
    async markPaid(change: MarkPaidChange): Promise<MarkPaidResult | null> {
      const at = change.now.toISOString();
      const result = await db.execute(sql`
        with deal as (
          update deals set status = ${change.to}
          where id = ${change.dealId}::uuid
            and status = ${change.from}
            and exists (select 1 from settlements s where s.deal_id = deals.id)
          returning id, creator_id
        ),
        latest as (
          select s.id, s.version, s.total_cents
          from settlements s join deal on s.deal_id = deal.id
          order by s.version desc
          limit 1
        ),
        confirmation as (
          insert into payment_confirmations (settlement_id, kind, actor_user_id, method, reference, amount_cents, created_at)
          select latest.id, 'founder_marked_paid', ${change.actorUserId}::uuid, ${change.method}, ${change.reference},
                 ${change.amountCents}::int, ${at}::timestamptz
          from latest
          returning id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${change.actorUserId}::uuid, 'user', 'deal.mark_paid', 'deal', deal.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text, 'confirmation_id', confirmation.id,
                                    'method', ${change.method}::text, 'amount_cents', ${change.amountCents}::int,
                                    'statement_total_cents', latest.total_cents, 'settlement_version', latest.version),
                 ${change.requestId}
          from deal, confirmation, latest
        ),
        notice as (
          insert into notifications_outbox (idempotency_key, to_email, template, payload, send_after, status)
          select 'E-16:deal:' || deal.id::text || ':v' || latest.version::text, u.email, 'payment.marked_paid',
                 jsonb_build_object('deal_id', deal.id, 'method', ${change.method}::text,
                                    'amount_cents', ${change.amountCents}::int, 'statement_total_cents', latest.total_cents),
                 ${at}::timestamptz, 'queued'
          from deal
          join latest on true
          join creators c on c.id = deal.creator_id
          join users u on u.id = c.user_id
          on conflict (idempotency_key) do nothing
        )
        select confirmation.id as confirmation_id, latest.id as settlement_id, latest.version as settlement_version,
               latest.total_cents as total_cents
        from confirmation, latest
      `);
      const row = rowsOf(result)[0];
      if (!row) return null;
      return {
        confirmationId: String(row.confirmation_id),
        settlementId: String(row.settlement_id),
        settlementVersion: Number(row.settlement_version),
        statementTotalCents: Number(row.total_cents),
        markedAt: change.now,
      };
    },
  };
}
