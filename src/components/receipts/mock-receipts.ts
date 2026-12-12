import type { PrivateReceipt, PublicReceipt } from "./contract";
import type { ReceiptActions } from "./receipt-api";
import type { ReceiptScreen } from "./receipt-model";

// Review aids: the receipt screens in every state, on sample data. Every name and figure is invented. The sample
// actions never reach a server.
const RECEIPT = {
  id: "sample-receipt",
  short_hash: "5b64c7f21a4e",
  startup_name: "Northwind Notes",
  offer_title: "Creator launch",
  creator_name: "Mei Tanaka" as string | null,
  completed_on: "2026-12-05",
  deliverables: { approved: 3, total: 3 },
  results: [
    { kind: "views" as const, value: 30000, source: "youtube_api" as const },
    { kind: "clicks" as const, value: 50, source: "link_page" as const },
    { kind: "signups" as const, value: 64, source: "server_event" as const },
    { kind: "customers" as const, value: 3, source: "stripe" as const },
    { kind: "revenue_cents" as const, value: 42000, source: "stripe" as const },
  ],
  attribution_window_days: 14,
  paid_marked_on: "2026-12-05",
  paid_within_agreed_days: true as boolean | null,
  confirmed_by_creator_on: "2026-12-05",
};

const issued = (role: "founder" | "creator", sharing: PrivateReceipt["sharing"]): ReceiptScreen => ({
  state: "issued",
  data: {
    state: "issued",
    viewer_role: role,
    receipt: { ...RECEIPT, amount_cents: 75000 },
    sharing,
    public_path: sharing.is_public ? "/r/sample-receipt" : null,
    feedback: (role === "creator" ? (["paid", "clear", "again"] as const) : (["delivered", "easy", "rebook"] as const)).map((question) => ({ question, answer: null })),
    rebook_path: role === "founder" ? "/founder/deals/sample/rebook" : null,
  },
});

const pub = (amount: number | null, name: string | null, counts: PublicReceipt["feedback_counts"]): ReceiptScreen => ({
  state: "public",
  data: { state: "public", receipt: { ...RECEIPT, creator_name: name, amount_cents: amount }, allow_search_engines: false, feedback_counts: counts },
});

export const MOCK_RECEIPT_STATES = [
  "creator",
  "creator-public",
  "founder",
  "founder-spend",
  "none-unacknowledged",
  "none-disputed",
  "none-not-settled",
  "public",
  "public-no-amount",
  "public-unnamed",
  "withdrawn",
  "not-found",
  "signed-out",
  "not-yours",
  "error",
  "loading",
] as const;

export function findMockReceipt(state: string): ReceiptScreen | null {
  const off = { is_public: false, allow_search_engines: false, show_spend: false };
  switch (state) {
    case "creator":
      return issued("creator", off);
    case "creator-public":
      return issued("creator", { ...off, is_public: true });
    case "founder":
      return issued("founder", off);
    case "founder-spend":
      return issued("founder", { ...off, is_public: true, show_spend: true });
    case "none-unacknowledged":
      return { state: "none", role: "founder", reason: "unacknowledged" };
    case "none-disputed":
      return { state: "none", role: "creator", reason: "disputed" };
    case "none-not-settled":
      return { state: "none", role: "creator", reason: "not_settled" };
    case "public":
      return pub(75000, "Mei Tanaka", { yes: 5, total: 6 });
    case "public-no-amount":
      return pub(null, "Mei Tanaka", null);
    case "public-unnamed":
      return pub(null, null, null);
    case "withdrawn":
      return { state: "withdrawn" };
    case "not-found":
      return { state: "not_found" };
    case "signed-out":
      return { state: "permission", reason: "signed_out" };
    case "not-yours":
      return { state: "permission", reason: "not_yours" };
    case "error":
      return { state: "error" };
    case "loading":
      return { state: "loading" };
    default:
      return null;
  }
}

export const sampleReceiptActions: ReceiptActions = {
  setSharing: async (change) => {
    const screen = issued("creator", { is_public: change.is_public ?? false, allow_search_engines: change.allow_search_engines ?? false, show_spend: change.show_spend ?? false });
    return screen.state === "issued" ? { ok: true, data: screen.data } : { ok: false, reason: "error" };
  },
  answer: async () => ({ ok: true }),
};
