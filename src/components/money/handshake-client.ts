import { apiCall, errorCodeOf, errorFieldsOf, newIdempotencyKey, type Send } from "@/components/api/api-call";
import { statementReadSchema, type DisputeInput, type MarkPaidInput, type ReviseInput, type StatementRead } from "./contract";

// "permission": signed in but not a party to this deal (403, or a 404 not_found). "expired": the session ended (401).
// "changed": the deal moved on while the screen was open (409), so the screen reloads. "invalid": the server refused a field.
export type LoadResult =
  | { ok: true; data: StatementRead }
  | { ok: false; reason: "network" | "expired" | "permission" | "error" };

export type ActionOutcome =
  | { ok: true; data: StatementRead }
  | { ok: false; reason: "network" | "expired" | "permission" | "changed" | "invalid" | "error"; fields?: readonly string[] };

export type HandshakeClient = {
  load: () => Promise<LoadResult>;
  markPaid: (input: MarkPaidInput) => Promise<ActionOutcome>;
  acknowledge: (statementVersion: number) => Promise<ActionOutcome>;
  dispute: (input: DisputeInput) => Promise<ActionOutcome>;
  resolve: (note: string) => Promise<ActionOutcome>;
  revise: (input: ReviseInput) => Promise<ActionOutcome>;
};

function parse(body: unknown): StatementRead | null {
  const parsed = statementReadSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

// The browser's side of the routes in contract.ts. Each action keeps its Idempotency-Key until the server answers, so
// pressing again after a lost reply repeats the same request and never makes a second payment mark or dispute.
export function createHandshakeClient(dealId: string, send?: Send): HandshakeClient {
  const base = `/api/v1/deals/${encodeURIComponent(dealId)}`;
  const keys = new Map<string, string>();

  async function post(name: string, path: string, body: unknown): Promise<ActionOutcome> {
    const key = keys.get(name) ?? newIdempotencyKey();
    keys.set(name, key);
    const reply = await apiCall(`${base}${path}`, { method: "POST", body, idempotencyKey: key }, send);
    if (reply === "network") return { ok: false, reason: "network" };
    keys.delete(name);
    if (reply.status === 200 || reply.status === 201) {
      const data = parse(reply.body);
      return data ? { ok: true, data } : { ok: false, reason: "error" };
    }
    const code = errorCodeOf(reply.body);
    if (reply.status === 401 || code === "unauthorized") return { ok: false, reason: "expired" };
    if (reply.status === 403 || reply.status === 404) return { ok: false, reason: "permission" };
    if (reply.status === 409) return { ok: false, reason: "changed" };
    if (reply.status === 422) return { ok: false, reason: "invalid", fields: errorFieldsOf(reply.body) };
    return { ok: false, reason: "error" };
  }

  return {
    async load() {
      const reply = await apiCall(`${base}/statement`, { method: "GET" }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      if (reply.status === 200) {
        const data = parse(reply.body);
        return data ? { ok: true, data } : { ok: false, reason: "error" };
      }
      if (reply.status === 401) return { ok: false, reason: "expired" };
      if (reply.status === 403 || (reply.status === 404 && errorCodeOf(reply.body) === "not_found")) return { ok: false, reason: "permission" };
      return { ok: false, reason: "error" };
    },
    markPaid: (input) => post("paid", "/payment", input),
    acknowledge: (statement_version) => post("ack", "/acknowledge", { statement_version }),
    dispute: (input) => post("dispute", "/dispute", input),
    resolve: (note) => post("resolve", "/dispute/resolve", { note }),
    revise: (input) => post("revise", "/statement/revisions", input),
  };
}
