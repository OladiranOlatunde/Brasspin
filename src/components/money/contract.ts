import { z } from "zod";

// B1 API contract from docs/api/ on backend/b1-api-docs-statement-get.
export const PAYMENT_METHODS = ["PayPal", "Wise", "bank", "Stripe", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const DISPUTE_REASONS = ["not_received", "wrong_amount", "other"] as const;
export type DisputeReason = (typeof DISPUTE_REASONS)[number];

export const REFERENCE_MAX = 100;
export const DISPUTE_NOTE_MAX = 300;
export const REVISION_REASON_MAX = 300;

export const HANDSHAKE_STATUSES = ["statement_issued", "paid_marked", "completed", "completed_unacknowledged", "disputed"] as const;
export type HandshakeStatus = (typeof HANDSHAKE_STATUSES)[number];

const cents = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

export const statementLineSchema = z.object({ code: z.string(), label: z.string(), cents: z.number().int() });

export const statementVersionSchema = z.object({
  version: z.number().int().positive(),
  issued_at: z.string(),
  terms_hash: z.string(),
  inputs_hash: z.string(),
  lines: z.array(statementLineSchema),
  base_cents: cents,
  bonus_cents: cents,
  total_cents: cents,
  excluded_would_add_cents: cents,
  revision_reason: z.string().nullable(),
  // Preview fixtures use this alias; the live API uses revision_reason.
  reason: z.string().nullable().optional(),
});

// The live GET response intentionally does not expose names, payment references, or acknowledgement details.
// Optional fields are retained only so the isolated preview route can keep its existing illustrative states.
export const statementReadSchema = z.object({
  deal_id: z.string(),
  status: z.string().min(1),
  currency: z.literal("USD"),
  versions: z.array(statementVersionSchema),
  startup_name: z.string().optional(),
  creator_name: z.string().optional(),
  acknowledged_version: z.number().int().positive().nullable().optional(),
  payment: z.object({
    amount_cents: cents,
    statement_total_cents: cents.optional(),
    method: z.enum(PAYMENT_METHODS),
    reference: z.string().optional(),
    marked_at: z.string(),
  }).nullable().optional(),
  respond_by: z.string().nullable().optional(),
  dispute: z.object({ reason: z.enum(DISPUTE_REASONS), note: z.string().nullable(), opened_at: z.string() }).nullable().optional(),
  receipt_id: z.string().nullable().optional(),
});

export type StatementRead = z.infer<typeof statementReadSchema>;
export type StatementVersion = z.infer<typeof statementVersionSchema>;

export const markPaidReplySchema = z.object({
  deal_id: z.string(),
  status: z.literal("paid_marked"),
  confirmation_id: z.string(),
  settlement_version: z.number().int().positive(),
  method: z.enum(PAYMENT_METHODS),
  amount_cents: cents,
  statement_total_cents: cents,
  marked_at: z.string(),
});

export const dealActionReplySchema = z.object({ deal_id: z.string(), status: z.string().min(1) });

export const receiptAvailabilitySchema = z.object({
  id: z.string().uuid(),
  status: z.literal("issued"),
  payload: z.object({ resolution: z.enum(["acknowledged", "dispute_resolved_by_creator"]) }),
});

export type MarkPaidReply = z.infer<typeof markPaidReplySchema>;
export type MarkPaidInput = { amount_cents: number; method: PaymentMethod; reference: string };
export type DisputeInput = { reason: DisputeReason; note: string | null };
export type ReviseInput = { reason: string; adjustment_cents: number };
