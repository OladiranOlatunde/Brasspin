import { addCents } from "@/lib/money";
import type { StatementRead } from "./contract";
import type { HandshakeClient } from "./handshake-client";
import type { HandshakeRole, HandshakeScreenName, HandshakeView } from "./handshake-screen";

// Review aids: the money screens in every state on invented data. Names, amounts and dates are not real. The sample client
// never reaches a server and returns a plausible next state, so a reviewer can click through.
const v1 = {
  version: 1,
  issued_at: "2026-12-02T09:00:00.000Z",
  terms_hash: "sample-terms-hash",
  inputs_hash: "sample-inputs-hash",
  base_cents: 50000,
  bonus_cents: 25000,
  excluded_would_add_cents: 0,
  total_cents: 75000,
  revision_reason: null,
  reason: null,
  lines: [
    { code: "BASE", label: "Base fee, 3 approved deliverables", cents: 50000 },
    { code: "VIEW_BONUS", label: "Views bonus, highest-viewed deliverable at 250,000 views", cents: 25000 },
    { code: "BONUS_CAP_ADJUSTMENT", label: "Bonus cap adjustment", cents: 0 },
  ],
};

const base: StatementRead = {
  deal_id: "sample",
  currency: "USD",
  startup_name: "Northwind Notes",
  creator_name: "Mei",
  status: "statement_issued",
  versions: [v1],
  acknowledged_version: null,
  payment: null,
  respond_by: null,
  dispute: null,
  receipt_id: null,
};

const marked = (amount_cents: number): StatementRead => ({
  ...base,
  status: "paid_marked",
  payment: { amount_cents, method: "bank", reference: "TRF-20481", marked_at: "2026-12-05T10:00:00.000Z" },
  respond_by: "2026-12-12T10:00:00.000Z",
});

const revised: StatementRead = {
  ...base,
  versions: [v1, { ...v1, version: 2, issued_at: "2026-12-04T09:00:00.000Z", total_cents: 70000, reason: "One video was reposted late.", lines: [...v1.lines, { code: "ADJUSTMENT", label: "Founder adjustment", cents: -5000 }] }],
};

const datasets: Record<string, StatementRead> = {
  empty: { ...base, versions: [] },
  issued: base,
  revised,
  marked: marked(75000),
  mismatch: marked(60000),
  completed: { ...marked(75000), status: "completed", acknowledged_version: 1, receipt_id: "sample-receipt" },
  unacknowledged: { ...marked(75000), status: "completed_unacknowledged" },
  disputed: { ...marked(60000), status: "disputed", dispute: { reason: "wrong_amount", note: "The transfer was $600.00, not $750.00.", opened_at: "2026-12-06T08:00:00.000Z" } },
};

export const MOCK_MONEY_STATES = [
  "founder-statement-issued",
  "founder-statement-empty",
  "founder-statement-acknowledged",
  "founder-payment-issued",
  "founder-payment-marked",
  "founder-payment-completed",
  "founder-payment-unacknowledged",
  "founder-payment-disputed",
  "founder-dispute-disputed",
  "creator-statement-revised",
  "creator-statement-empty",
  "creator-payment-issued",
  "creator-payment-marked",
  "creator-payment-mismatch",
  "creator-payment-completed",
  "creator-payment-unacknowledged",
  "creator-payment-disputed",
  "creator-dispute-marked",
  "creator-dispute-disputed",
  "creator-payment-loading",
  "creator-payment-error",
  "creator-payment-permission",
  "creator-payment-expired",
] as const;

export type MockMoney = { role: HandshakeRole; screen: HandshakeScreenName; view: HandshakeView };

export function findMockMoney(key: string): MockMoney | null {
  const [role, screen, state] = key.split("-") as [string, string, string];
  if (!(MOCK_MONEY_STATES as readonly string[]).includes(key)) return null;
  const view: HandshakeView =
    state === "loading" ? { state: "loading" }
    : state === "error" ? { state: "error" }
    : state === "permission" ? { state: "permission" }
    : state === "expired" ? { state: "expired" }
    : state === "acknowledged" ? { state: "ready", data: { ...datasets["issued"]!, acknowledged_version: 1 } }
    : { state: "ready", data: datasets[state === "marked" && screen === "dispute" ? "marked" : state]! };
  return { role: role as HandshakeRole, screen: screen as HandshakeScreenName, view };
}

// Each sample action answers with the next plausible state.
export function sampleClient(current: StatementRead): HandshakeClient {
  let receiptAvailable = Boolean(current.receipt_id);
  return {
    load: async () => ({ ok: true, data: current }),
    hasReceipt: async () => receiptAvailable ? "available" : "none",
    markPaid: async (input) => ({ ok: true, data: { ...current, status: "paid_marked", payment: { amount_cents: input.amount_cents, method: input.method, reference: input.reference, marked_at: "2026-12-05T10:00:00.000Z" }, respond_by: "2026-12-12T10:00:00.000Z" } }),
    acknowledge: async () => { receiptAvailable = true; return { ok: true, data: { ...current, status: "completed", acknowledged_version: 1, receipt_id: "sample-receipt" } }; },
    dispute: async (input) => ({ ok: true, data: { ...current, status: "disputed", dispute: { reason: input.reason, note: input.note, opened_at: "2026-12-06T08:00:00.000Z" } } }),
    resolve: async () => { receiptAvailable = true; return { ok: true, data: { ...current, status: "completed", receipt_id: "sample-receipt" } }; },
    revise: async (input) => {
      const last = current.versions.at(-1)!;
      return { ok: true, data: { ...current, versions: [...current.versions, { ...last, version: last.version + 1, total_cents: addCents(last.total_cents, input.adjustment_cents), reason: input.reason }] } };
    },
  };
}
