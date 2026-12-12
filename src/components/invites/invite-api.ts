import { apiCall, errorCodeOf, errorFieldsOf, newIdempotencyKey, type Send } from "@/components/api/api-call";
import { dealHref } from "./invite-contract";
import type { AcceptActions, AcceptResult, DeclineResult, ProfileField, ProfileInput, SignInLinkResult } from "./invite-types";

const PROFILE_FIELDS: readonly ProfileField[] = ["display_name", "adult_attested"];

// The browser's side of POST /api/v1/invites/{token}/accept and /decline. The Idempotency-Key is kept until an answer
// arrives, so pressing again after a lost reply asks for the same acceptance, never a second one.
export function createInviteActions(token: string, send?: Send): AcceptActions {
  const base = `/api/v1/invites/${encodeURIComponent(token)}`;
  let acceptKey: string | null = null;

  return {
    signInHref: `/sign-in?returnTo=${encodeURIComponent(`/invite/${token}`)}`,

    async accept(profile: ProfileInput): Promise<AcceptResult> {
      acceptKey ??= newIdempotencyKey();
      const body: Record<string, unknown> = {};
      if (profile.displayName !== undefined) body.display_name = profile.displayName;
      if (profile.adultAttested !== undefined) body.adult_attested = profile.adultAttested;
      const reply = await apiCall(`${base}/accept`, { method: "POST", body, idempotencyKey: acceptKey }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      acceptKey = null;
      const { status } = reply;
      if (status === 200 || status === 201) {
        const dealId = (reply.body as { deal_id?: unknown } | null)?.deal_id;
        return typeof dealId === "string" && dealId !== "" ? { ok: true, dealHref: dealHref(dealId) } : { ok: false, reason: "error" };
      }
      const code = errorCodeOf(reply.body);
      if (status === 403 && code === "forbidden") return { ok: false, reason: "wrong_account" };
      if (status === 404) return { ok: false, reason: "closed" };
      if (status === 409) return { ok: false, reason: "unavailable" };
      if (status === 422) {
        const named = errorFieldsOf(reply.body).filter((field): field is ProfileField => (PROFILE_FIELDS as readonly string[]).includes(field));
        if (named.length > 0) return { ok: false, reason: "needs_profile", fields: named };
      }
      return { ok: false, reason: "error" };
    },

    // No Idempotency-Key and no session: the token in the path is the credential, and the server bounds repeats itself.
    // Any 2xx is the one answer the server gives; everything else is "try again", with no word about the invitation.
    async requestSignInLink(): Promise<SignInLinkResult> {
      const reply = await apiCall(`${base}/signin-link`, { method: "POST", body: {} }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      return reply.status === 202 ? { ok: true } : { ok: false, reason: "error" };
    },

    async decline(): Promise<DeclineResult> {
      const reply = await apiCall(`${base}/decline`, { method: "POST", body: {} }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      if (reply.status === 200) return { ok: true };
      return { ok: false, reason: reply.status === 404 ? "closed" : "error" };
    },
  };
}
