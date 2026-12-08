import { apiCall, errorFieldsOf, newIdempotencyKey, type Send } from "@/components/api/api-call";
import { inviteFrom } from "./founder-invite-contract";
import type { CreateResult, FounderActions, FounderInvite } from "./invite-types";

type Answered = { ok: true; invite: FounderInvite } | { ok: false };

// The browser's side of POST /api/v1/offers/{id}/invites, /resend and /revoke. Each action keeps its Idempotency-Key until
// an answer arrives, so pressing again after a lost reply asks for the same thing, never a second invite. The private link
// comes back only in the reply to create or resend; it goes into the returned invite and nowhere else (not a URL, a
// log or storage).
export function createFounderActions(offerId: string, origin: string, send?: Send): FounderActions {
  const base = `/api/v1/offers/${encodeURIComponent(offerId)}/invites`;
  const keys = new Map<string, string>();
  const keyFor = (slot: string) => {
    let key = keys.get(slot);
    if (!key) {
      key = newIdempotencyKey();
      keys.set(slot, key);
    }
    return key;
  };

  async function change(path: string, slot: string): Promise<Answered> {
    const reply = await apiCall(path, { method: "POST", body: {}, idempotencyKey: keyFor(slot) }, send);
    if (reply === "network") return { ok: false };
    keys.delete(slot);
    if (reply.status !== 200) return { ok: false };
    const invite = inviteFrom(reply.body, origin);
    return invite ? { ok: true, invite } : { ok: false };
  }

  return {
    async create(input): Promise<CreateResult> {
      const email = input.email.trim().toLowerCase();
      const slot = `create:${email}:${input.note ?? ""}:${input.promoCode ?? ""}`;
      const body: Record<string, unknown> = { email: input.email, note: input.note };
      if (input.promoCode !== undefined) body.promo_code = input.promoCode;
      const reply = await apiCall(base, { method: "POST", body, idempotencyKey: keyFor(slot) }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      keys.delete(slot);
      const { status } = reply;
      if (status === 201) {
        const invite = inviteFrom(reply.body, origin);
        return invite ? { ok: true, invite } : { ok: false, reason: "error" };
      }
      if (status === 402) return { ok: false, reason: "no_capacity" };
      if (status === 409) {
        const allowed = (reply.body as { allowed?: unknown } | null)?.allowed;
        if (Array.isArray(allowed) && allowed.includes("resend")) return { ok: false, reason: "duplicate" };
        return { ok: false, reason: Array.isArray(allowed) && allowed.length === 0 ? "not_live" : "error" };
      }
      if (status === 422) {
        const fields = errorFieldsOf(reply.body);
        if (fields.includes("email")) return { ok: false, reason: "invalid_email" };
        if (fields.includes("promo_code")) {
          const details = (reply.body as { error?: { details?: unknown } }).error?.details;
          const item = Array.isArray(details) ? (details.find((entry) => (entry as { field?: unknown })?.field === "promo_code") as { rule?: unknown; message?: unknown } | undefined) : undefined;
          if (item?.rule === "required") return { ok: false, reason: "needs_promo" };
          if (typeof item?.message === "string") return { ok: false, reason: "invalid_promo", message: item.message };
        }
      }
      return { ok: false, reason: "error" };
    },
    resend: (inviteId) => change(`${base}/${encodeURIComponent(inviteId)}/resend`, `resend:${inviteId}`),
    revoke: (inviteId) => change(`${base}/${encodeURIComponent(inviteId)}/revoke`, `revoke:${inviteId}`),
  };
}
