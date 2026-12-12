import type { ReceiptBasis, ReceiptToIssue } from "@/server/domain/receipt";

// What the creator's confirmation reads and writes (PRD US-05, F-47, ADR-018, ADR-023).

export type DealForConfirm = {
  dealId: string;
  status: string;
  confirmBy: Date | null;
  confirmedAt: Date | null;
  creatorUserId: string;
  founderUserId: string;
  termsSnapshot: unknown;
  termsHash: string;
  canonVersion: number;
  offerSlug: string;
  // The destination every link of this deal points at.
  productUrl: string | null;
  creatorHandle: string;
  measurementDays: number;
};

export type ConfirmedDeliverable = {
  deliverableId: string;
  seq: number;
  title: string;
  dueAt: Date;
  code: string;
};

export type NewDeliverable = {
  id: string;
  seq: number;
  title: string;
  dueAt: Date;
  linkId: string;
  code: string;
  destinationUrl: string;
};

export type ConfirmChange = {
  dealId: string;
  from: string;
  to: string;
  confirmedAt: Date;
  deliverables: NewDeliverable[];
  actorUserId: string;
  requestId: string;
};

export type ExpireChange = {
  from: string;
  to: string;
  now: Date;
  requestId: string;
};

export type ResolveDisputeChange = {
  dealId: string;
  from: string;
  to: string;
  actorUserId: string;
  // Which party resolved. Written into the audit row.
  resolvedBy: "creator" | "founder";
  requestId: string;
  // The creator resolving issues a receipt in the same statement; the founder resolving does not.
  receipt: ReceiptToIssue | null;
};

export interface DealRepository {
  findDealForConfirm(dealId: string): Promise<DealForConfirm | null>;
  // The deliverables and links already made for a deal, in seq order. Empty before confirmation.
  listConfirmedDeliverables(dealId: string): Promise<ConfirmedDeliverable[]>;
  // One atomic change: the deal to `active` with confirmed_at, one deliverable and one tracking
  // link per row, and an audit row. Applies only while the deal is still `from` and its
  // confirm_by has not passed. Returns false when nothing changed. Throws UniqueViolation on a
  // link code that is taken, so the caller can retry with new codes.
  confirmDeal(change: ConfirmChange): Promise<boolean>;
  // Every deal still awaiting confirmation whose confirm_by has passed becomes `to`, each frees
  // its slot (offers.slots_filled - 1), and each gets an audit row, in one statement. Returns the
  // ids it expired. Running it again finds nothing new.
  expireUnconfirmed(change: ExpireChange): Promise<string[]>;
  // PRD 10.5.3 `disputed` exits (R9, R26). One atomic change: the deal moves from `from` to `to`
  // only while it is still `from`, and writes one audit row. Returns false when nothing changed.
  // With a receipt, the same statement inserts it (one per deal) and the deal moves only while the
  // newest marked-paid row is still for the receipt's statement.
  resolveDispute(change: ResolveDisputeChange): Promise<boolean>;
  // The statement and mark-paid row a receipt is built from; null when the deal was never marked paid.
  findReceiptBasis(dealId: string): Promise<ReceiptBasis | null>;
}
