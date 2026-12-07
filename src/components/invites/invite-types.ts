import type { OfferDeliverable, UsageRights } from "@/components/offers/offer-types";
import type { InviteStatus } from "@/server/domain/enums";
import type { Terms } from "@/server/domain/terms";

export type { InviteStatus, Terms };

// The founder's row for one invite. Mirrors InviteView in src/server/invites/service.ts, plus two fields the server
// does not return yet (marked): the private link and the email-delivery state. Both are optional, and the screen
// shows nothing for an absent one.
export type FounderInvite = {
  inviteId: string;
  status: InviteStatus;
  inviteeEmail: string | null;
  expiresAt: string; // ISO timestamp
  sendCount: number;
  maxSends: number;
  createdAt: string; // ISO timestamp
  link?: string | null; // not in InviteView: the raw token only travels in the email today
  delivery?: "pending" | "sent" | "failed"; // not in InviteView: the outbox state
  dealId?: string | null; // not in InviteView: the deal an accepted invite created
};

// What the creator reads before signing in: TokenView (src/server/invites/service.ts) as the screen needs it. The
// deliverables carry days after the creator confirms the terms, never a calendar date, because the due dates start then.
export type InviteDeliverable = { seq: number; title: string; dueInDays: number };

// The offer's usage rights as the server stores them (offer-input.ts). Absent keys read as "no".
export type InviteRights = { organicRepost: boolean; paidAdsDays: number; sparkCode: boolean; crossPost: boolean; collabPost: boolean };

export type InvitePreview = {
  founderName: string | null;
  startupName: string;
  offerTitle: string | null;
  founderNote: string | null;
  terms: Terms;
  deliverables: readonly InviteDeliverable[];
  rights: InviteRights;
  payment: "on_completion" | "batch";
  expiresAt: string; // ISO timestamp
  invitedAddress: string | null; // already masked by the server ("j***@example.com")
};

export type Session = "signed_out" | "signed_in" | "wrong_account";

export type AcceptView =
  | { state: "loading" }
  | { state: "valid"; preview: InvitePreview; session: Session }
  | { state: "accepted"; dealHref: string }
  | { state: "already_accepted"; dealHref: string }
  | { state: "declined" }
  | { state: "closed" } // expired, revoked, used, declined or unknown: one answer, so a visitor cannot tell which
  | { state: "expired_known"; expiresAt: string } // the founder, signed in, sees why
  | { state: "revoked_known" }
  | { state: "unavailable"; preview: InvitePreview } // the offer cannot take another creator right now
  | { state: "changed" }
  | { state: "load_failed" } // the page could not ask the server (busy or down); nothing is known about the invite
  | { state: "error"; preview: InvitePreview };

// The two things a creator with no profile yet must add to accept (the server answers 422 with these fields).
export type ProfileField = "display_name" | "adult_attested";
export type ProfileInput = { displayName?: string; adultAttested?: boolean };

export type AcceptResult =
  | { ok: true; dealHref: string }
  | { ok: false; reason: "network" | "closed" | "error" | "wrong_account" | "unavailable" }
  | { ok: false; reason: "needs_profile"; fields: readonly ProfileField[] };

export type DeclineResult = { ok: true } | { ok: false; reason: "network" | "closed" | "error" };

export type AcceptActions = {
  accept: (profile: ProfileInput) => Promise<AcceptResult>;
  decline: () => Promise<DeclineResult>;
  // Where "Sign in" goes: the sign-in page, which returns here. Opening it changes nothing.
  signInHref: string;
};

export type FounderInviteView =
  | { state: "loading" }
  | { state: "empty_offer" }
  | { state: "denied" }
  | { state: "ready"; offer: FounderOfferSummary; invites: readonly FounderInvite[]; capacity: "available" | "none" };

// The read-only summary beside the form: what the creator will be asked to agree to.
export type FounderOfferSummary = {
  offerTitle: string;
  startupName: string;
  terms: Terms;
  deliverables: readonly OfferDeliverable[];
  usageRights: UsageRights;
  paymentDays: number;
  deliverableType: "sponsored_distribution" | "ugc_production" | "hybrid" | "affiliate";
};

export type CreateResult =
  | { ok: true; invite: FounderInvite }
  | { ok: false; reason: "duplicate" | "no_capacity" | "invalid_email" | "network" | "error" };

export type FounderActions = {
  create: (input: { email: string; note: string | null }) => Promise<CreateResult>;
  resend: (inviteId: string) => Promise<{ ok: true; invite: FounderInvite } | { ok: false }>;
  revoke: (inviteId: string) => Promise<{ ok: true; invite: FounderInvite } | { ok: false }>;
};
