import type { ReceiptBasis, ReceiptToIssue } from "@/server/domain/receipt";

// What acknowledging, disputing and the 7-day silence read and write (PRD 10.5.3, 10.5.5; tick T11).

export type DealForAcknowledgement = {
  dealId: string;
  status: string;
  creatorUserId: string;
  founderUserId: string;
  // When the founder marked the deal paid (the newest founder_marked_paid row); null when none.
  paidMarkedAt: Date | null;
  settlementId: string | null;
};

export type ResolveChange = {
  dealId: string;
  from: string;
  to: string;
  // payment_confirmations.kind
  kind: "creator_acknowledged" | "creator_disputed";
  reason: string | null;
  note: string | null;
  actorUserId: string;
  // The deal applies only while it was marked paid after this moment (now minus the window).
  cutoff: Date;
  now: Date;
  requestId: string;
  // Dispute only: queue E-18 to the creator, the founder and this address. Ids only in the payload.
  notifySupportEmail: string | null;
  // Acknowledge only: the receipt, inserted by the same statement that completes the deal. Null for a dispute.
  receipt: ReceiptToIssue | null;
};

export type ElapseChange = {
  from: string;
  to: string;
  // Deals marked paid at or before this moment are past the window.
  cutoff: Date;
  limit: number;
  requestId: string;
};

export interface AcknowledgementRepository {
  findDealForAcknowledgement(dealId: string): Promise<DealForAcknowledgement | null>;
  // The statement and mark-paid row a receipt is built from; null when the deal was never marked paid.
  findReceiptBasis(dealId: string): Promise<ReceiptBasis | null>;
  // One atomic change: the deal moves `from` to `to`, a payment_confirmations row, an audit row and
  // (disputes) the outbox rows are written together. Applies only while the deal is still `from`
  // and marked paid after the cutoff (and, with a receipt, still for the receipt's statement); the
  // receipt row is part of the same statement. Returns false when nothing changed.
  resolve(change: ResolveChange): Promise<boolean>;
  // T11: every deal in `from` whose marked-paid moment is at or before the cutoff becomes `to`
  // with an auto_unacknowledged row and an audit row. No receipt. Returns the deal ids.
  // Running it again, or two at once, finds nothing new.
  elapse(change: ElapseChange): Promise<string[]>;
}
