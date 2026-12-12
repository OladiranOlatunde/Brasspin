import { z } from "zod";

// PROPOSED CONTRACT for Backend 1 to confirm (docs/api/ does not exist yet). The receipt screens are built against
// exactly these shapes and read nothing else. Errors use the PRD envelope { error: { code, message, details } }.
// Money is integer cents. Dates are "YYYY-MM-DD" (UTC days). Nothing here carries a free-text field from either party.
//
//   GET  /api/v1/deals/{dealId}/receipt            session; founder or creator of the deal -> PrivateReceiptReply
//   POST /api/v1/receipts/{receiptId}/sharing      session; Idempotency-Key required       -> 200 PrivateReceiptReply
//        body: { is_public?, allow_search_engines? }  (the creator's controls)  or  { show_spend? }  (the founder's)
//        a party sending the other party's field gets 403 forbidden
//   POST /api/v1/receipts/{receiptId}/feedback     session; Idempotency-Key required       -> 200 { question, answer }
//        body: { question, answer: "yes" | "no" }; disabled (409 state_conflict) when the deal was disputed
//   GET  /api/v1/receipts/public/{id}              no session                              -> PublicReceiptReply
//        404 { error: { code: "not_found" } } with the SAME body for an unknown id and for a receipt that is not public

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const cents = z.number().int().nonnegative();

export const EVIDENCE_SOURCES = ["link_page", "pixel", "server_event", "stripe", "youtube_api", "creator_reported"] as const;
export type EvidenceSource = (typeof EVIDENCE_SOURCES)[number];

export const RESULT_KINDS = ["views", "clicks", "signups", "customers", "revenue_cents"] as const;
export type ResultKind = (typeof RESULT_KINDS)[number];

const resultSchema = z.object({
  kind: z.enum(RESULT_KINDS),
  value: z.number().int().nonnegative(), // revenue_cents is cents; the others are counts
  source: z.enum(EVIDENCE_SOURCES),
});

// What both the private and the public receipt carry. Whatever the creator or the founder has not allowed is absent
// from the public reply, not hidden by the screen.
const receiptBody = {
  id: z.string().min(1),
  short_hash: z.string().regex(/^[0-9a-f]{12}$/),
  startup_name: z.string().min(1),
  offer_title: z.string().min(1),
  creator_name: z.string().nullable(), // null when the creator has not opted in to being named
  completed_on: day,
  deliverables: z.object({ approved: z.number().int().nonnegative(), total: z.number().int().positive() }),
  results: z.array(resultSchema),
  attribution_window_days: z.number().int().positive(),
  paid_marked_on: day,
  paid_within_agreed_days: z.boolean().nullable(),
  confirmed_by_creator_on: day,
};

export const FEEDBACK_QUESTIONS = ["delivered", "easy", "rebook", "paid", "clear", "again"] as const;
export type FeedbackQuestion = (typeof FEEDBACK_QUESTIONS)[number];

export const privateReceiptSchema = z.object({
  state: z.literal("issued"),
  viewer_role: z.enum(["founder", "creator"]),
  receipt: z.object({ ...receiptBody, amount_cents: cents }),
  sharing: z.object({ is_public: z.boolean(), allow_search_engines: z.boolean(), show_spend: z.boolean() }),
  public_path: z.string().startsWith("/r/").nullable(),
  feedback: z.array(z.object({ question: z.enum(FEEDBACK_QUESTIONS), answer: z.enum(["yes", "no"]).nullable() })),
  rebook_path: z.string().startsWith("/").nullable(), // founder only
});

// A deal that has no receipt, and why. "unacknowledged": the creator did not acknowledge in time, so none is issued
// (founder ruling 1, 7 Dec 2026). "disputed": none until a dispute is resolved. "not_settled": the deal is earlier than that.
export const noReceiptSchema = z.object({
  state: z.literal("none"),
  viewer_role: z.enum(["founder", "creator"]),
  reason: z.enum(["unacknowledged", "disputed", "not_settled"]),
});

export const privateReceiptReplySchema = z.discriminatedUnion("state", [privateReceiptSchema, noReceiptSchema]);

export const publicReceiptSchema = z.object({
  state: z.literal("public"),
  receipt: z.object({ ...receiptBody, amount_cents: cents.nullable() }), // null unless the founder allowed spend
  allow_search_engines: z.boolean(),
  feedback_counts: z.object({ yes: z.number().int().nonnegative(), total: z.number().int().min(3) }).nullable(), // only from 3 responses
});

// Shown for a receipt an operator voided after it was public (PRD US-12): no details.
export const withdrawnReceiptSchema = z.object({ state: z.literal("withdrawn") });

export const publicReceiptReplySchema = z.discriminatedUnion("state", [publicReceiptSchema, withdrawnReceiptSchema]);

export type PrivateReceipt = z.infer<typeof privateReceiptSchema>;
export type NoReceipt = z.infer<typeof noReceiptSchema>;
export type PublicReceipt = z.infer<typeof publicReceiptSchema>;
export type ReceiptData = PrivateReceipt["receipt"] | PublicReceipt["receipt"];

export const privateReceiptPath = (dealId: string): string => `/api/v1/deals/${encodeURIComponent(dealId)}/receipt`;
export const publicReceiptPath = (id: string): string => `/api/v1/receipts/public/${encodeURIComponent(id)}`;
export const sharingPath = (receiptId: string): string => `/api/v1/receipts/${encodeURIComponent(receiptId)}/sharing`;
export const feedbackPath = (receiptId: string): string => `/api/v1/receipts/${encodeURIComponent(receiptId)}/feedback`;
