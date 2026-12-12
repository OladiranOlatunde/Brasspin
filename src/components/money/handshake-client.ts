import { apiCall, errorAllowedOf, errorCodeOf, errorDetailsOf, errorFieldsOf, newIdempotencyKey, type ApiFieldError, type Send } from "@/components/api/api-call";
import { dealActionReplySchema, markPaidReplySchema, receiptAvailabilitySchema, statementReadSchema, type DisputeInput, type MarkPaidInput, type ReviseInput, type StatementRead } from "./contract";

export type LoadResult =
  | { ok: true; data: StatementRead }
  | { ok: false; reason: "network" | "expired" | "permission" | "rate_limited" | "error"; retryAfter?: string };

export type ActionOutcome =
  | { ok: true; data: StatementRead }
  | { ok: false; reason: "network" | "expired" | "permission" | "changed" | "invalid" | "rate_limited" | "error"; fields?: readonly string[]; errors?: readonly ApiFieldError[]; allowed?: readonly string[]; retryAfter?: string };

export type HandshakeClient = {
  load: () => Promise<LoadResult>;
  hasReceipt: () => Promise<"available" | "none" | "error">;
  markPaid: (input: MarkPaidInput) => Promise<ActionOutcome>;
  acknowledge: () => Promise<ActionOutcome>;
  dispute: (input: DisputeInput) => Promise<ActionOutcome>;
  resolve?: (note: string) => Promise<ActionOutcome>;
  revise?: (input: ReviseInput) => Promise<ActionOutcome>;
};

function parseStatement(body: unknown): StatementRead | null {
  const parsed = statementReadSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

// The browser side of the documented statement and payment endpoints. Each action keeps its key after a lost response.
export function createHandshakeClient(dealId: string, send?: Send): HandshakeClient {
  const base = `/api/v1/deals/${encodeURIComponent(dealId)}`;
  const keys = new Map<string, string>();
  let latest: StatementRead | null = null;

  async function post(name: string, path: string, body?: unknown): Promise<ActionOutcome> {
    const key = keys.get(name) ?? newIdempotencyKey();
    keys.set(name, key);
    const reply = await apiCall(`${base}${path}`, { method: "POST", ...(body === undefined ? {} : { body }), idempotencyKey: key }, send);
    if (reply === "network") return { ok: false, reason: "network" };
    keys.delete(name);
    if ((reply.status === 200 || reply.status === 201) && latest) {
      if (name === "paid") {
        const parsed = markPaidReplySchema.safeParse(reply.body);
        if (!parsed.success) return { ok: false, reason: "error" };
        latest = { ...latest, status: parsed.data.status, payment: { amount_cents: parsed.data.amount_cents, statement_total_cents: parsed.data.statement_total_cents, method: parsed.data.method, marked_at: parsed.data.marked_at } };
        return { ok: true, data: latest };
      }
      const parsed = dealActionReplySchema.safeParse(reply.body);
      if (!parsed.success || parsed.data.deal_id !== dealId) return { ok: false, reason: "error" };
      latest = { ...latest, status: parsed.data.status };
      if (parsed.data.status === "completed") latest = { ...latest, receipt_id: null };
      return { ok: true, data: latest };
    }
    const code = errorCodeOf(reply.body);
    if (reply.status === 401 || code === "unauthorized") return { ok: false, reason: "expired" };
    // The API intentionally gives parties and non-parties the same 404. Do not infer a role from that response.
    if (reply.status === 403 || reply.status === 404) return { ok: false, reason: "permission" };
    if (reply.status === 409) return { ok: false, reason: "changed", allowed: errorAllowedOf(reply.body) };
    if (reply.status === 422) return { ok: false, reason: "invalid", fields: errorFieldsOf(reply.body), errors: errorDetailsOf(reply.body) };
    if (reply.status === 429) return { ok: false, reason: "rate_limited", retryAfter: reply.retryAfter };
    return { ok: false, reason: "error" };
  }

  return {
    async load() {
      const reply = await apiCall(`${base}/statement`, { method: "GET" }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      if (reply.status === 200) {
        const data = parseStatement(reply.body);
        if (!data) return { ok: false, reason: "error" };
        latest = data;
        return { ok: true, data };
      }
      if (reply.status === 401) return { ok: false, reason: "expired" };
      // 404 is deliberately identical for an unknown id and a non-party.
      if (reply.status === 403 || reply.status === 404) return { ok: false, reason: "permission" };
      if (reply.status === 429) return { ok: false, reason: "rate_limited", retryAfter: reply.retryAfter };
      return { ok: false, reason: "error" };
    },
    async hasReceipt() {
      const reply = await apiCall(`${base}/receipt`, { method: "GET" }, send);
      if (reply === "network") return "error";
      if (reply.status === 404) return "none";
      if (reply.status !== 200) return "error";
      return receiptAvailabilitySchema.safeParse(reply.body).success ? "available" : "error";
    },
    markPaid: (input) => post("paid", "/statement/mark-paid", input),
    // The endpoint accepts no body.
    acknowledge: () => post("ack", "/acknowledge"),
    dispute: (input) => post("dispute", "/dispute", input),
  };
}
