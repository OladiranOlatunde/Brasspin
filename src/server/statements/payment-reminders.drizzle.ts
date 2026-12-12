import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import type { PaymentReminderRepository, PaymentStageChange } from "@/server/statements/payment-reminders";

// The only module with the SQL of the payment reminder and overdue steps. One statement each. The
// notice key (`E-17:deal:<id>:v<version>:<stage>`) is the natural key: every other write is inserted
// from the notice rows that were really new, and a deal that already has its notice for this version and stage is left out before the batch limit, so a backlog drains, so a repeat, or a tick running at the same time (it waits
// on the unique key, or skips the locked deal), writes nothing. A deal that has left statement_issued
// is not selected, and the row lock makes a concurrent mark-paid either finish first or wait.

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

export function createDrizzlePaymentReminderRepository(db: Database): PaymentReminderRepository {
  return {
    async apply(change: PaymentStageChange): Promise<string[]> {
      const overdue = change.stage === "overdue";
      const result = await db.execute(sql`
        with due as (
          select d.id, d.startup_id, s.id as settlement_id, s.version
          from deals d
          join lateral (
            select id, version, issued_at from settlements where deal_id = d.id order by version desc limit 1
          ) s on true
          where d.status = ${change.dealStatus} and s.issued_at <= ${change.issuedBefore.toISOString()}::timestamptz
            and not exists (
              select 1 from notifications_outbox o
              where o.idempotency_key = 'E-17:deal:' || d.id::text || ':v' || s.version::text || ':' || ${change.stage}::text
            )
          order by s.issued_at, d.id
          limit ${change.limit}
          for update of d skip locked
        ),
        notices as (
          insert into notifications_outbox (idempotency_key, to_email, template, payload, send_after, status)
          select 'E-17:deal:' || due.id::text || ':v' || due.version::text || ':' || ${change.stage}::text, u.email, 'E-17',
                 jsonb_build_object('deal_id', due.id::text, 'settlement_id', due.settlement_id::text, 'version', due.version, 'stage', ${change.stage}::text),
                 ${change.now.toISOString()}::timestamptz, 'queued'
          from due
          join startups st on st.id = due.startup_id
          join users u on u.id = st.owner_user_id
          on conflict (idempotency_key) do nothing
          returning payload ->> 'deal_id' as deal_id
        ),
        events as (
          insert into reliability_events (subject_type, subject_id, kind, deal_id, occurred_at)
          select 'founder', st.owner_user_id, 'payment_overdue', d.id, ${change.now.toISOString()}::timestamptz
          from notices n
          join deals d on d.id = n.deal_id::uuid
          join startups st on st.id = d.startup_id
          where ${overdue}::boolean
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', ${overdue ? "payment.overdue" : "payment.reminder"}::text, 'deal', n.deal_id::uuid, null,
                 jsonb_build_object('stage', ${change.stage}::text), ${change.requestId}
          from notices n
        )
        select deal_id from notices
      `);
      return rowsOf(result).map((row) => String(row.deal_id));
    },
  };
}
