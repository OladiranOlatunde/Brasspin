import type { AcceptActions, AcceptView, FounderActions, FounderInvite, FounderInviteView, FounderOfferSummary, InvitePreview } from "./invite-types";

// Review aids: the invite screens in every state, on sample data. Every name, address and amount is invented. The
// sample actions never reach a server, send an email or change anything.
export const SAMPLE_PREVIEW: InvitePreview = {
  founderName: "Sam Rivera",
  startupName: "Northwind Notes",
  offerTitle: "One launch video for the meeting-notes app.",
  founderNote: "I liked your terminal walkthroughs. I'd love one on how teams find decisions after a call.",
  terms: {
    currency: "USD",
    deliverablesTotal: 1,
    baseCents: 35000,
    totalCapCents: 50000,
    bonus: {
      capCents: 15000,
      views: { mode: "best_deliverable_only", minViewsGate: 1000, tiers: [{ thresholdViews: 5000, amountCents: 5000 }, { thresholdViews: 20000, amountCents: 15000 }] },
    },
  },
  deliverables: [{ seq: 1, title: "Deliverable 1", dueInDays: 14 }],
  rights: { organicRepost: true, paidAdsDays: 0, sparkCode: false, crossPost: false, collabPost: false },
  payment: "on_completion",
  expiresAt: "2026-12-14T09:00:00.000Z",
  invitedAddress: "j***@example.com",
};

export const MOCK_ACCEPT_STATES = [
  "signed-in",
  "signed-out",
  "sign-in-sent",
  "wrong-account",
  "accepted",
  "already-accepted",
  "declined",
  "closed",
  "expired-known",
  "revoked-known",
  "unavailable",
  "changed",
  "error",
  "load-failed",
  "needs-profile",
  "loading",
] as const;

export function findMockAccept(state: string): AcceptView | null {
  const preview = SAMPLE_PREVIEW;
  switch (state) {
    case "signed-in":
      return { state: "valid", preview, session: "signed_in" };
    case "signed-out":
      return { state: "valid", preview, session: "signed_out" };
    case "sign-in-sent":
      return { state: "sign_in_sent", preview };
    case "wrong-account":
      return { state: "valid", preview, session: "wrong_account" };
    case "accepted":
      return { state: "accepted", dealHref: "/creator/deals" };
    case "already-accepted":
      return { state: "already_accepted", dealHref: "/creator/deals" };
    case "declined":
      return { state: "declined" };
    case "closed":
      return { state: "closed" };
    case "expired-known":
      return { state: "expired_known", expiresAt: preview.expiresAt };
    case "revoked-known":
      return { state: "revoked_known" };
    case "unavailable":
      return { state: "unavailable", preview };
    case "changed":
      return { state: "changed" };
    case "error":
      return { state: "error", preview };
    case "load-failed":
      return { state: "load_failed" };
    case "needs-profile":
      return { state: "valid", preview, session: "signed_in" };
    case "loading":
      return { state: "loading" };
    default:
      return null;
  }
}

export const sampleAcceptActions: AcceptActions = {
  accept: async () => ({ ok: true, dealHref: "/creator/deals" }),
  decline: async () => ({ ok: true }),
  signInHref: "/sign-in",
  requestSignInLink: async () => ({ ok: true }),
};

// The "needs-profile" sample: the first press asks for a name and the 18+ line, the second goes through.
export const sampleNeedsProfileActions: AcceptActions = {
  ...sampleAcceptActions,
  accept: async (profile) =>
    profile.displayName === undefined && profile.adultAttested === undefined
      ? { ok: false, reason: "needs_profile", fields: ["display_name", "adult_attested"] }
      : { ok: true, dealHref: "/creator/deals" },
};

const SAMPLE_OFFER: FounderOfferSummary = {
  offerTitle: "One launch video",
  startupName: SAMPLE_PREVIEW.startupName,
  terms: SAMPLE_PREVIEW.terms,
  deliverablesTotal: 1,
  rights: { organicRepost: true, paidAdsDays: 0, sparkCode: false, crossPost: false, collabPost: false },
  deliverableType: "sponsored_distribution",
};

const invite = (over: Partial<FounderInvite> & Pick<FounderInvite, "inviteId" | "status" | "inviteeEmail">): FounderInvite => ({
  expiresAt: "2026-12-14T09:00:00.000Z",
  sendCount: 1,
  maxSends: 3,
  createdAt: "2026-12-07T09:00:00.000Z",
  ...over,
});

export const MOCK_FOUNDER_STATES = ["ready", "with-invites", "no-capacity", "empty-offer", "not-live", "load-failed", "loading", "denied"] as const;

export function findMockFounder(state: string): FounderInviteView | null {
  switch (state) {
    case "ready":
      return { state: "ready", offer: SAMPLE_OFFER, invites: [], capacity: "available" };
    case "with-invites":
      return {
        state: "ready",
        offer: SAMPLE_OFFER,
        capacity: "available",
        invites: [
          invite({ inviteId: "inv-1", status: "pending", inviteeEmail: "dana@example.com", link: "https://example.com/invite/sample-link-not-real", delivery: "sent" }),
          invite({ inviteId: "inv-2", status: "pending", inviteeEmail: "lee@example.com", sendCount: 3, delivery: "failed" }),
          invite({ inviteId: "inv-3", status: "accepted", inviteeEmail: "kim@example.com", dealId: "sample", delivery: "sent" }),
          invite({ inviteId: "inv-4", status: "declined", inviteeEmail: "ora@example.com" }),
          invite({ inviteId: "inv-5", status: "revoked", inviteeEmail: "pat@example.com" }),
          invite({ inviteId: "inv-6", status: "expired", inviteeEmail: "sky@example.com", expiresAt: "2026-12-01T09:00:00.000Z" }),
        ],
      };
    case "no-capacity":
      return { state: "ready", offer: SAMPLE_OFFER, invites: [], capacity: "none" };
    case "empty-offer":
      return { state: "empty_offer" };
    case "not-live":
      return { state: "not_live" };
    case "load-failed":
      return { state: "load_failed" };
    case "loading":
      return { state: "loading" };
    case "denied":
      return { state: "denied" };
    default:
      return null;
  }
}

// The sample create keeps an in-page list only; the address "taken@example.com" shows the duplicate answer.
export const sampleFounderActions: FounderActions = {
  create: async ({ email, promoCode }) => {
    if (email.toLowerCase() === "taken@example.com") return { ok: false, reason: "duplicate" };
    if (email.toLowerCase() === "promo@example.com" && promoCode === undefined) return { ok: false, reason: "needs_promo" };
    return { ok: true, invite: invite({ inviteId: `sample-${email}`, status: "pending", inviteeEmail: email, delivery: "pending" }) };
  },
  resend: async (inviteId) => ({ ok: true, invite: invite({ inviteId, status: "pending", inviteeEmail: "dana@example.com", sendCount: 2 }) }),
  revoke: async (inviteId) => ({ ok: true, invite: invite({ inviteId, status: "revoked", inviteeEmail: "dana@example.com" }) }),
};
