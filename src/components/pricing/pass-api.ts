import { z } from "zod";
import { apiCall, errorCodeOf, errorReasonOf, newIdempotencyKey, type Send } from "@/components/api/api-call";
import type { PassKind, StartCheckout } from "./pricing-types";

// POST /api/v1/passes { kind } answers 201 { pass, checkout_url } (src/server/passes/handlers.ts). The reply is checked
// before anything is followed. The Idempotency-Key is kept for a kind until a checkout opens, so pressing twice or
// retrying after a lost reply asks for the same checkout, never a second one.
const createdSchema = z.object({ checkout_url: z.string().min(1) });

export function createCheckoutStarter(send?: Send): StartCheckout {
  const keys = new Map<PassKind, string>();
  return async (kind) => {
    const key = keys.get(kind) ?? newIdempotencyKey();
    keys.set(kind, key);
    const response = await apiCall("/api/v1/passes", { method: "POST", body: { kind }, idempotencyKey: key }, send);
    if (response === "network") return { ok: false, reason: "error" };
    if (response.status === 201) {
      const parsed = createdSchema.safeParse(response.body);
      if (!parsed.success) return { ok: false, reason: "error" };
      keys.delete(kind);
      return { ok: true, url: parsed.data.checkout_url };
    }
    // A refusal is an answer: a new press is a new request.
    keys.delete(kind);
    const code = errorCodeOf(response.body);
    if (response.status === 401 || code === "unauthorized") return { ok: false, reason: "sign_in" };
    if (code === "state_conflict") {
      const reason = errorReasonOf(response.body);
      if (reason === "seats_taken") return { ok: false, reason: "sold_out" };
      if (reason === "pass_already_open") return { ok: false, reason: "already_open" };
    }
    return { ok: false, reason: "error" };
  };
}
