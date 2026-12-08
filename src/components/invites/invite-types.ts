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

// What the creator reads before signing in. TokenView (src/server/invites/service.ts) carries the frozen money terms
// and the masked address; the deliverables, dates, rights and payment timing below come from the same snapshot and
// are not in TokenView yet (Needs another lane).
export type InvitePreview = {
  founderName: string; // not in TokenView
  startupName: string;
  offerTitle: string | null;
  founderNote: string | null;
  terms: Terms;
  deliverables: readonly OfferDeliverable[]; // not in TokenView
  usageRights: UsageRights; // not in TokenView
  paymentDays: number; // not in TokenView
  deliverableType: "sponsored_distribution" | "ugc_production" | "hybrid" | "affiliate"; // not in TokenView
  expiresAt: string; // ISO timestamp
  invitedAddress: string | null; // already masked by the server ("j***@example.com")
};

export type Session = "signed_out" | "signed_in" | "wrong_account";

export type AcceptView =
  | { state: "loading" }
  | { state: "valid"; preview: InvitePreview; session: Session }
  | { state: "sign_in_sent"; preview: InvitePreview }
  | { state: "accepted"; preview: InvitePreview }
  | { state: "already_accepted"; dealHref: string }
  | { state: "declined" }
  | { state: "closed" } // expired, revoked, used, declined or unknown: one answer, so a visitor cannot tell which
  | { state: "expired_known"; expiresAt: string } // the founder, signed in, sees why
  | { state: "revoked_known" }
  | { state: "unavailable"; preview: InvitePreview } // the offer cannot take another creator right now
  | { state: "changed" }
  | { state: "error"; preview: InvitePreview };

export type ActionResult = { ok: true } | { ok: false; reason: "network" | "closed" | "error" };

export type AcceptActions = {
  accept: () => Promise<ActionResult>;
  decline: () => Promise<ActionResult>;
  sendSignInLink: () => Promise<ActionResult>;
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
  deliverableType: InvitePreview["deliverableType"];
};

export type CreateResult =
  | { ok: true; invite: FounderInvite }
  | { ok: false; reason: "duplicate" | "no_capacity" | "invalid_email" | "network" | "error" };

export type FounderActions = {
  create: (input: { email: string; note: string | null }) => Promise<CreateResult>;
  resend: (inviteId: string) => Promise<{ ok: true; invite: FounderInvite } | { ok: false }>;
  revoke: (inviteId: string) => Promise<{ ok: true; invite: FounderInvite } | { ok: false }>;
};
