import { CURRENT_CANON_VERSION, hashCanonical, verifyCanonicalHash } from "@/server/domain/canon";
import { isCents } from "@/lib/money";

// The receipt of a completed deal (PRD 10.5.3, US-12; founder ruling 1 of 7 Dec 2026). Pure: no I/O.
//
// A receipt is issued only when the creator acknowledges a payment marked as sent, or when the
// creator resolves a dispute. Silence (completed_unacknowledged) and the founder resolving a
// dispute issue none. The stored payload is the minimum the deal needs to be proven later: ids, the
// terms hash, the settlement, the total in cents, dates and the payment method. It never holds the
// mark-paid reference, an email address or a handle: who the parties are is read from their own
// rows when a receipt is shown, and only as the receipt's privacy flags allow.

export const RECEIPT_RESOLUTIONS = ["acknowledged", "dispute_resolved_by_creator"] as const;
export type ReceiptResolution = (typeof RECEIPT_RESOLUTIONS)[number];

export const RECEIPT_PAYLOAD_VERSION = 1;

// What the statement and the mark-paid row say, read before the deal moves.
export type ReceiptBasis = {
  dealId: string;
  termsHash: string;
  settlementId: string;
  settlementVersion: number;
  totalCents: number;
  settlementIssuedAt: Date;
  paidMarkedAt: Date;
  // payment_confirmations.method of the newest founder_marked_paid row.
  method: string | null;
};

export type ReceiptPayload = {
  payload_version: number;
  deal_id: string;
  terms_hash: string;
  settlement_id: string;
  settlement_version: number;
  total_cents: number;
  method: string | null;
  resolution: ReceiptResolution;
  settlement_issued_at: string;
  paid_marked_at: string;
  completed_at: string;
};

export type BuiltReceipt = { payload: ReceiptPayload; contentHash: string; canonVersion: number };

// A built receipt and the statement it was built from, as the writers receive it.
export type ReceiptToIssue = BuiltReceipt & { settlementId: string };

const iso = (date: Date, field: string): string => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error(`receipt: ${field} is not a valid date`);
  return date.toISOString();
};

// Picks exactly the fields above, one by one, so an extra property on the input (a reference, an
// email, a handle) can never reach the payload.
export function buildReceipt(basis: ReceiptBasis, resolution: ReceiptResolution, completedAt: Date): BuiltReceipt {
  if (!isCents(basis.totalCents)) throw new Error("receipt: total is not integer cents");
  if (!Number.isInteger(basis.settlementVersion) || basis.settlementVersion < 1) throw new Error("receipt: bad settlement version");
  if (!RECEIPT_RESOLUTIONS.includes(resolution)) throw new Error("receipt: unknown resolution");
  const payload: ReceiptPayload = {
    payload_version: RECEIPT_PAYLOAD_VERSION,
    deal_id: basis.dealId,
    terms_hash: basis.termsHash,
    settlement_id: basis.settlementId,
    settlement_version: basis.settlementVersion,
    total_cents: basis.totalCents,
    method: basis.method,
    resolution,
    settlement_issued_at: iso(basis.settlementIssuedAt, "settlement_issued_at"),
    paid_marked_at: iso(basis.paidMarkedAt, "paid_marked_at"),
    completed_at: iso(completedAt, "completed_at"),
  };
  return { payload, contentHash: hashCanonical(payload, CURRENT_CANON_VERSION), canonVersion: CURRENT_CANON_VERSION };
}

// ---- Reading a receipt

export type StoredReceipt = {
  id: string;
  dealId: string;
  payload: ReceiptPayload;
  contentHash: string;
  canonVersion: number;
  isPublic: boolean;
  allowSearchEngines: boolean;
  showSpend: boolean;
  voidedAt: Date | null;
  createdAt: Date;
};

// Names read from the parties' own rows when the receipt is shown. Never an email, never the reference.
export type ReceiptParties = { startupName: string; creatorHandle: string; creatorDisplayName: string };

export type PartyReceiptView = {
  id: string;
  deal_id: string;
  status: "issued" | "withdrawn";
  payload: ReceiptPayload;
  content_hash: string;
  // False when the stored payload no longer hashes to content_hash (it proves unchanged, not true).
  hash_matches: boolean;
  is_public: boolean;
  allow_search_engines: boolean;
  show_spend: boolean;
  startup_name: string;
  creator: { handle: string; display_name: string };
  created_at: string;
};

// The two parties see the whole receipt, including the exact total whatever show_spend says.
export function partyReceiptView(receipt: StoredReceipt, parties: ReceiptParties): PartyReceiptView {
  return {
    id: receipt.id,
    deal_id: receipt.dealId,
    status: receipt.voidedAt === null ? "issued" : "withdrawn",
    payload: receipt.payload,
    content_hash: receipt.contentHash,
    hash_matches: verifyCanonicalHash(receipt.payload, receipt.contentHash, receipt.canonVersion),
    is_public: receipt.isPublic,
    allow_search_engines: receipt.allowSearchEngines,
    show_spend: receipt.showSpend,
    startup_name: parties.startupName,
    creator: { handle: parties.creatorHandle, display_name: parties.creatorDisplayName },
    created_at: receipt.createdAt.toISOString(),
  };
}

export type PublicReceiptView =
  | { id: string; status: "withdrawn" }
  | {
      id: string;
      status: "issued";
      completed_at: string;
      startup_name: string;
      creator: { handle: string; display_name: string };
      // Only when the founder allowed it (show_spend). Otherwise the key is absent.
      total_cents?: number;
      // "index" only when the creator ticked allow search engines.
      robots: "index" | "noindex";
      content_hash: string;
    };

// What a visitor may see of /r/[id]. Null when the creator has not made the receipt public: the
// caller answers 404, the same as for a receipt that does not exist. The creator opting in is what
// allows their name and handle to appear; the deal id, terms, settlement, method and the reference
// are never public.
export function publicReceiptView(receipt: StoredReceipt, parties: ReceiptParties): PublicReceiptView | null {
  if (!receipt.isPublic) return null;
  if (receipt.voidedAt !== null) return { id: receipt.id, status: "withdrawn" };
  return {
    id: receipt.id,
    status: "issued",
    completed_at: receipt.payload.completed_at,
    startup_name: parties.startupName,
    creator: { handle: parties.creatorHandle, display_name: parties.creatorDisplayName },
    ...(receipt.showSpend ? { total_cents: receipt.payload.total_cents } : {}),
    robots: receipt.allowSearchEngines ? "index" : "noindex",
    content_hash: receipt.contentHash,
  };
}
