import { and, asc, eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { creators, deals, deliverables, offers, startups, trackingLinks } from "@/db/schema";
import { loadReceiptBasis, markedPaidStillFor, receiptCte } from "@/server/receipts/sql";
import { uniqueViolationOf } from "@/server/offers/repository.drizzle";
import type {
  ConfirmChange,
  ConfirmedDeliverable,
  DealForConfirm,
  DealRepository,
  ExpireChange,
  ResolveDisputeChange,
} from "@/server/deals/repository";

// The only module that writes SQL for deals' confirmation. Each change is one statement, so it is
// atomic on its own, with no transaction needed (node-postgres pool, ADR-041).

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

export function createDrizzleDealRepository(db: Database): DealRepository {
  return {
    async findDealForConfirm(dealId: string): Promise<DealForConfirm | null> {
      const rows = await db
        .select({
          dealId: deals.id,
          status: deals.status,
          confirmBy: deals.confirmBy,
          confirmedAt: deals.confirmedAt,
          creatorUserId: creators.userId,
          founderUserId: startups.ownerUserId,
          termsSnapshot: deals.termsSnapshot,
          termsHash: deals.termsHash,
          canonVersion: deals.canonVersion,
          offerSlug: offers.slug,
          productUrl: offers.productUrl,
          creatorHandle: creators.handle,
          measurementDays: deals.measurementDays,
        })
        .from(deals)
        .innerJoin(offers, eq(deals.offerId, offers.id))
        .innerJoin(startups, eq(deals.startupId, startups.id))
        .innerJoin(creators, eq(deals.creatorId, creators.id))
        .where(eq(deals.id, dealId))
        .limit(1);
      return rows[0] ?? null;
    },

    async listConfirmedDeliverables(dealId: string): Promise<ConfirmedDeliverable[]> {
      const rows = await db
        .select({
          deliverableId: deliverables.id,
          seq: deliverables.seq,
          title: deliverables.title,
          dueAt: deliverables.dueAt,
          code: trackingLinks.code,
        })
        .from(deliverables)
        .innerJoin(trackingLinks, eq(trackingLinks.deliverableId, deliverables.id))
        .where(and(eq(deliverables.dealId, dealId)))
        .orderBy(asc(deliverables.seq));
      return rows;
    },

    // The deal UPDATE is the gate: its WHERE holds the status and the 72-hour window, and every
    // later step reads only the rows it changed, so a lost race or a late click writes nothing.
    async confirmDeal(change: ConfirmChange): Promise<boolean> {
      const at = change.confirmedAt.toISOString();
      const rows = JSON.stringify(
        change.deliverables.map((row) => ({
          id: row.id,
          seq: row.seq,
          title: row.title,
          due_at: row.dueAt.toISOString(),
          link_id: row.linkId,
          code: row.code,
          destination_url: row.destinationUrl,
        })),
      );
      try {
        const result = await db.execute(sql`
          with deal as (
            update deals set status = ${change.to}, confirmed_at = ${at}::timestamptz
            where id = ${change.dealId}::uuid
              and status = ${change.from}
              and confirm_by is not null
              and confirm_by >= ${at}::timestamptz
            returning id
          ),
          made as (
            insert into deliverables (id, deal_id, seq, title, due_at)
            select x.id, deal.id, x.seq, x.title, x.due_at
            from deal, jsonb_to_recordset(${rows}::jsonb) as x(id uuid, seq smallint, title text, due_at timestamptz)
            returning id
          ),
          links as (
            insert into tracking_links (id, deliverable_id, code, destination_url)
            select x.link_id, x.id, x.code, x.destination_url
            from made join jsonb_to_recordset(${rows}::jsonb)
              as x(id uuid, link_id uuid, code text, destination_url text) on x.id = made.id
            returning id
          ),
          log as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${change.actorUserId}::uuid, 'user', 'deal.confirm', 'deal', deal.id,
                   jsonb_build_object('status', ${change.from}::text),
                   jsonb_build_object('status', ${change.to}::text, 'deliverables', (select count(*) from made)),
                   ${change.requestId}
            from deal
          )
          select id from deal
        `);
        return rowsOf(result).length > 0;
      } catch (error) {
        throw uniqueViolationOf(error) ?? error;
      }
    },

    async expireUnconfirmed(change: ExpireChange): Promise<string[]> {
      const now = change.now.toISOString();
      const result = await db.execute(sql`
        with expired as (
          update deals set status = ${change.to}
          where status = ${change.from} and confirm_by is not null and confirm_by < ${now}::timestamptz
          returning id, offer_id
        ),
        freed as (
          update offers o set slots_filled = o.slots_filled - c.n
          from (select offer_id, count(*)::int as n from expired group by offer_id) c
          where o.id = c.offer_id
          returning o.id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deal.expire_unconfirmed', 'deal', expired.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text),
                 ${change.requestId}
          from expired
        )
        select id from expired
      `);
      return rowsOf(result).map((row) => String(row.id));
    },

    findReceiptBasis: (dealId: string) => loadReceiptBasis(db, dealId),

    async resolveDispute(change: ResolveDisputeChange): Promise<boolean> {
      const result = await db.execute(sql`
        with resolved as (
          update deals set status = ${change.to}
          where id = ${change.dealId}::uuid and status = ${change.from}
            and ${change.receipt ? markedPaidStillFor(sql`deals.id`, change.receipt) : sql`true`}
          returning id
        ),
        ${change.receipt ? sql`${receiptCte("resolved", change.receipt)},` : sql``}
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${change.actorUserId}::uuid, 'user', 'deal.resolve_dispute', 'deal', resolved.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text, 'resolved_by', ${change.resolvedBy}::text),
                 ${change.requestId}
          from resolved
        )
        select id from resolved
      `);
      return rowsOf(result).length > 0;
    },
  };
}
