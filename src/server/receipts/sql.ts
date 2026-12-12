import { sql, type SQL } from "drizzle-orm";
import type { Database } from "@/db/client";
import type { ReceiptBasis, ReceiptToIssue } from "@/server/domain/receipt";

// SQL shared by the two writers that issue a receipt (acknowledge, creator resolves a dispute) and
// by the reader. The receipt row is a CTE of the very statement that moves the deal, so the deal
// and its receipt commit together or not at all.

export const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

// The newest founder_marked_paid row of a deal and the statement it was for. `dealId` is a SQL
// expression for the deal's id.
const newestMarkedPaid = (dealId: SQL) => sql`
  select pc.settlement_id, pc.created_at, pc.method
  from payment_confirmations pc join settlements s on s.id = pc.settlement_id
  where s.deal_id = ${dealId} and pc.kind = 'founder_marked_paid'
  order by pc.created_at desc, pc.id desc
  limit 1`;

// A guard for the deal UPDATE: the receipt was built from this statement, so the deal may only move
// while the newest marked-paid row is still for it (a revised statement in between must not be
// sealed under the old number).
export const markedPaidStillFor = (dealId: SQL, receipt: { settlementId: string }): SQL =>
  sql`exists (select 1 from (${newestMarkedPaid(dealId)}) q where q.settlement_id = ${receipt.settlementId}::uuid)`;

// `moved` names the CTE that holds the deal row the statement just moved. One receipt per deal
// (receipts.deal_id is unique); a second attempt writes nothing.
export function receiptCte(moved: "moved" | "resolved", receipt: ReceiptToIssue): SQL {
  const movedName = sql.raw(moved);
  return sql`receipt as (
    insert into receipts (deal_id, settlement_id, payload, content_hash, canon_version)
    select ${movedName}.id, ${receipt.settlementId}::uuid, ${JSON.stringify(receipt.payload)}::jsonb, ${receipt.contentHash}, ${receipt.canonVersion}
    from ${movedName}
    on conflict (deal_id) do nothing
    returning id
  )`;
}

// The statement a receipt is built from: the newest founder_marked_paid row, its settlement, the
// deal's frozen terms hash. Null when the deal was never marked paid.
export async function loadReceiptBasis(db: Database, dealId: string): Promise<ReceiptBasis | null> {
  const result = await db.execute(sql`
    select d.id as deal_id, s.terms_hash, s.id as settlement_id, s.version, s.total_cents, s.issued_at,
           mp.created_at as paid_marked_at, mp.method
    from deals d
    cross join lateral (${newestMarkedPaid(sql`d.id`)}) mp
    join settlements s on s.id = mp.settlement_id
    where d.id = ${dealId}::uuid
  `);
  const row = rowsOf(result)[0];
  if (!row) return null;
  return {
    dealId: String(row.deal_id),
    termsHash: String(row.terms_hash),
    settlementId: String(row.settlement_id),
    settlementVersion: Number(row.version),
    totalCents: Number(row.total_cents),
    settlementIssuedAt: new Date(row.issued_at as string | Date),
    paidMarkedAt: new Date(row.paid_marked_at as string | Date),
    method: row.method === null || row.method === undefined ? null : String(row.method),
  };
}
