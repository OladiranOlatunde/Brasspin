import { z } from "zod";

// PROPOSED CONTRACT for the payment handshake (PRD US-10, US-11; founder rulings of 7 Dec 2026, items 1, 2 and 11).
// Backend 1 owns the routes; none exist yet and docs/api/ has no entry. The screens in this folder are built against these
// shapes and an injected client, so the real routes plug in without a screen change. Backend: confirm or correct each one.
//
//   GET  /api/v1/deals/{dealId}/statement            -> 200 StatementRead (versions is [] until a statement is issued)
//   POST /api/v1/deals/{dealId}/statement/revisions  {reason, adjustment_cents}      founder only, before acknowledgement
//   POST /api/v1/deals/{dealId}/payment              {amount_cents, method, reference}   founder: mark paid
//   POST /api/v1/deals/{dealId}/acknowledge          {statement_version}                 creator
//   POST /api/v1/deals/{dealId}/dispute              {reason, note}                      creator
//   POST /api/v1/deals/{dealId}/dispute/resolve      {note}                              creator or founder; the destination follows the actor
//
// Every POST carries `Idempotency-Key` (R15) and answers 200 with the fresh StatementRead, so a screen shows the server's
// state, never its own guess. Errors use the PRD envelope {error:{code,message,details}}: 401 unauthorized, 403 forbidden,
// 404 not_found, 409 state_conflict (the deal moved on), 422 validation_failed (details: [{field, rule, message}]),
// 429 rate_limited. Money is integer USD cents. Dates are ISO 8601 UTC.

export const PAYMENT_METHODS = ["bank", "paypal", "wise", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const DISPUTE_REASONS = ["not_received", "wrong_amount", "other"] as const;
export type DisputeReason = (typeof DISPUTE_REASONS)[number];

export const REFERENCE_MAX = 100;
export const DISPUTE_NOTE_MAX = 300;
export const REVISION_REASON_MAX = 300;

// The deal states this slice shows (PRD 10.5.3). `statement_issued` also covers "no statement yet" with versions = [].
export const HANDSHAKE_STATUSES = ["statement_issued", "paid_marked", "completed", "completed_unacknowledged", "disputed"] as const;
export type HandshakeStatus = (typeof HANDSHAKE_STATUSES)[number];

const cents = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

export const statementLineSchema = z.object({ code: z.string(), label: z.string(), cents: z.number().int() });

export const statementVersionSchema = z.object({
  version: z.number().int().positive(),
  issued_at: z.string(),
  total_cents: cents,
  lines: z.array(statementLineSchema),
  // The founder's reason for a revision; null on version 1.
  reason: z.string().nullable(),
});

export const statementReadSchema = z.object({
  deal_id: z.string(),
  startup_name: z.string(),
  creator_name: z.string(),
  status: z.enum(HANDSHAKE_STATUSES),
  // Ascending; every version stays visible. The last one is current.
  versions: z.array(statementVersionSchema),
  // The version the creator acknowledged, or null.
  acknowledged_version: z.number().int().positive().nullable(),
  // The founder's mark-paid, once made.
  payment: z
    .object({ amount_cents: cents, method: z.enum(PAYMENT_METHODS), reference: z.string(), marked_at: z.string() })
    .nullable(),
  // When the creator's window to acknowledge or dispute ends (7 days from the mark).
  respond_by: z.string().nullable(),
  dispute: z.object({ reason: z.enum(DISPUTE_REASONS), note: z.string().nullable(), opened_at: z.string() }).nullable(),
  // Present only after an acknowledgement or a dispute resolution. Never present for silence (ruling 1).
  receipt_id: z.string().nullable(),
});
export type StatementRead = z.infer<typeof statementReadSchema>;
export type StatementVersion = z.infer<typeof statementVersionSchema>;

export type MarkPaidInput = { amount_cents: number; method: PaymentMethod; reference: string };
export type DisputeInput = { reason: DisputeReason; note: string | null };
export type ReviseInput = { reason: string; adjustment_cents: number };
