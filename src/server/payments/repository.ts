// What marking a statement paid reads and writes (PRD US-11, 10.5.3, 10.5.5).

export type DealForPayment = {
  dealId: string;
  status: string;
  creatorUserId: string;
  founderUserId: string;
  // The newest statement version, the one being paid. Null when none has been issued.
  settlementId: string | null;
  settlementVersion: number | null;
  totalCents: number | null;
};

export type MarkPaidChange = {
  dealId: string;
  from: string;
  to: string;
  actorUserId: string;
  method: string;
  reference: string;
  amountCents: number;
  now: Date;
  requestId: string;
};

export type MarkPaidResult = {
  confirmationId: string;
  settlementId: string;
  settlementVersion: number;
  statementTotalCents: number;
  markedAt: Date;
};

export interface PaymentRepository {
  findDealForPayment(dealId: string): Promise<DealForPayment | null>;
  // One atomic change: the deal moves from `from` to `to`, one `founder_marked_paid` row is written
  // against the newest statement, one audit row, and the creator's notice is queued in the outbox.
  // The deal UPDATE is the gate: it applies only while the deal is still `from`, so a double submit
  // or a race writes exactly once. Returns null when nothing changed.
  markPaid(change: MarkPaidChange): Promise<MarkPaidResult | null>;
}
