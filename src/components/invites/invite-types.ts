import type { OfferDeliverable, UsageRights } from "@/components/offers/offer-types";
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
