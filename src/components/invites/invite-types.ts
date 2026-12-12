import type { InviteStatus } from "@/server/domain/enums";
import type { Terms } from "@/server/domain/terms";

export type { InviteStatus, Terms };

// The founder's row for one invite: InviteView in src/server/invites/service.ts. `link` is the one thing the list
// never returns: the server keeps only a hash of the token, so the private link exists only in the reply to creating
// or resending an invite, and the screen holds it in memory until the page closes.
export type FounderInvite = {
  inviteId: string;
  status: InviteStatus;
  inviteeEmail: string | null;
  expiresAt: string; // ISO timestamp
  sendCount: number;
  maxSends: number;
  createdAt: string; // ISO timestamp
  link?: string | null; // from the create or resend reply only; never read back
  // The email's state from the server. "sent" means handed to the sender, never read or delivered; "not_sent" means
  // suppressed or withdrawn before sending; "unknown" means the server has no record.
  delivery?: "pending" | "sent" | "failed" | "not_sent" | "unknown";
  dealId?: string | null; // the deal an accepted invite created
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
  | { state: "sign_in_sent"; preview: InvitePreview } // a sign-in link was asked for; the screen says so, whatever the server knows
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

// POST /api/v1/invites/{token}/signin-link answers 202 for every token and every outcome, so "ok" means only that the
// request was made. It never says whether an email was sent.
export type SignInLinkResult = { ok: true } | { ok: false; reason: "network" | "error" };

export type DeclineResult = { ok: true } | { ok: false; reason: "network" | "closed" | "error" };

export type AcceptActions = {
  accept: (profile: ProfileInput) => Promise<AcceptResult>;
  decline: () => Promise<DeclineResult>;
  // Where "Sign in" goes: the sign-in page, which returns here. Opening it changes nothing.
  signInHref: string;
  // Asks the server to email a sign-in link to the address on the invitation. The screen never learns whether one was sent.
  requestSignInLink: () => Promise<SignInLinkResult>;
};

export type FounderInviteView =
  | { state: "loading" }
  | { state: "empty_offer" }
  | { state: "denied" }
  | { state: "not_live" } // the offer is a draft, paused, ended or full: it cannot take invites now
  | { state: "load_failed" } // the page could not ask the server; nothing is known
  | { state: "ready"; offer: FounderOfferSummary; invites: readonly FounderInvite[]; capacity: "available" | "none" };

export type FounderRights = { organicRepost: boolean; paidAdsDays: number; sparkCode: boolean; crossPost: boolean; collabPost: boolean };
export type FounderDeliverableType = "sponsored_distribution" | "ugc_production" | "hybrid" | "affiliate";

// The read-only summary beside the form: the offer's terms as the server holds them. The server's owner view of an
// offer has no payment schedule, so the summary does not state one; the creator's own screen does.
export type FounderOfferSummary = {
  offerTitle: string | null;
  startupName: string;
  terms: Terms;
  deliverablesTotal: number;
  rights: FounderRights;
  deliverableType: FounderDeliverableType | null;
};

export type CreateResult =
  | { ok: true; invite: FounderInvite }
  | { ok: false; reason: "duplicate" | "no_capacity" | "invalid_email" | "needs_promo" | "not_live" | "network" | "error" }
  | { ok: false; reason: "invalid_promo"; message: string };

export type FounderActions = {
  create: (input: { email: string; note: string | null; promoCode?: string }) => Promise<CreateResult>;
  resend: (inviteId: string) => Promise<{ ok: true; invite: FounderInvite } | { ok: false }>;
  revoke: (inviteId: string) => Promise<{ ok: true; invite: FounderInvite } | { ok: false }>;
};
