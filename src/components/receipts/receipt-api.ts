import { apiCall, newIdempotencyKey, type Send } from "@/components/api/api-call";
import { feedbackPath, privateReceiptSchema, sharingPath, type FeedbackQuestion, type PrivateReceipt } from "./contract";

export type SharingChange = { is_public?: boolean; allow_search_engines?: boolean; show_spend?: boolean };

export type SharingResult = { ok: true; data: PrivateReceipt } | { ok: false; reason: "network" | "forbidden" | "signed_out" | "error" };
export type AnswerResult = { ok: true } | { ok: false; reason: "network" | "signed_out" | "error" };

export type ReceiptActions = {
  setSharing: (change: SharingChange) => Promise<SharingResult>;
  answer: (question: FeedbackQuestion, answer: "yes" | "no") => Promise<AnswerResult>;
};

// The browser's side of the sharing and feedback calls. Each action keeps its Idempotency-Key until an answer arrives, so a
// retry after a lost reply asks for the same change, never a second one.
export function createReceiptActions(receiptId: string, send?: Send): ReceiptActions {
  const keys = new Map<string, string>();
  const keyFor = (name: string) => {
    let key = keys.get(name);
    if (!key) {
      key = newIdempotencyKey();
      keys.set(name, key);
    }
    return key;
  };

  return {
    async setSharing(change) {
      const name = `sharing:${JSON.stringify(change)}`;
      const reply = await apiCall(sharingPath(receiptId), { method: "POST", body: change, idempotencyKey: keyFor(name) }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      keys.delete(name);
      if (reply.status === 401) return { ok: false, reason: "signed_out" };
      if (reply.status === 403) return { ok: false, reason: "forbidden" };
      const parsed = reply.status === 200 ? privateReceiptSchema.safeParse(reply.body) : null;
      return parsed?.success ? { ok: true, data: parsed.data } : { ok: false, reason: "error" };
    },

    async answer(question, answer) {
      const name = `feedback:${question}`;
      const reply = await apiCall(feedbackPath(receiptId), { method: "POST", body: { question, answer }, idempotencyKey: keyFor(name) }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      keys.delete(name);
      if (reply.status === 200) return { ok: true };
      if (reply.status === 401) return { ok: false, reason: "signed_out" };
      return { ok: false, reason: "error" };
    },
  };
}
