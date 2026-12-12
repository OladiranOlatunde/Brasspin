// What the invite workflow reads and writes (ADR-038, proposed). SQL lives in repository.drizzle.ts.
import type { DealCap } from "@/server/passes/repository";

export type InviteOffer = {
  offerId: string;
  startupId: string;
  startupName: string;
  ownerUserId: string;
  title: string | null;
  status: string;
  slotsTotal: number | null;
  slotsFilled: number;
  terms: unknown;
  deliverableType: string | null;
  commercialSource: string | null;
  measurementDays: number;
  attributionDays: number;
  linkMode: string;
  usesPromoCodes: boolean;
};

export type InviteRow = {
  id: string;
  offerId: string;
  inviteeEmail: string | null;
  status: string;
  expiresAt: Date;
  termsHash: string;
  promoCode: string | null;
  founderNote: string | null;
  sendCount: number;
  lastSentAt: Date;
  acceptedDealId: string | null;
  createdAt: Date;
  // The outbox row of the latest send: "queued", "sent", "failed" or "suppressed". Null when there is none (blanked or purged).
  deliveryStatus: string | null;
};

// An invite as the token holder meets it: with the offer it is for, and who accepted it.
export type TokenInvite = InviteRow & {
  inviteeEmailHash: string;
  startupId: string;
  startupName: string;
  offerTitle: string | null;
  offerStatus: string;
  slotsTotal: number | null;
  slotsFilled: number;
  termsSnapshot: Record<string, unknown>;
  canonVersion: number;
  // The user behind the creator profile on the deal this invite became, if any.
  acceptedByUserId: string | null;
  // What the creator sees about the founder and the work, as the offer reads now.
  founderName: string | null;
  usageRights: Record<string, unknown> | null;
  paymentSchedule: string;
};

export type Outbox = {
  idempotencyKey: string;
  toEmail: string;
  template: string;
  payload: Record<string, unknown>;
};

export type Audit = { actorUserId: string | null; actorKind: "user" | "system"; action: string; requestId: string };

export type NewInvite = {
  id: string;
  offerId: string;
  startupId: string;
  createdByUserId: string;
  email: string;
  emailHash: string;
  tokenHash: string;
  expiresAt: Date;
  termsSnapshot: Record<string, unknown>;
  termsHash: string;
  canonVersion: number;
  promoCode: string | null;
  founderNote: string | null;
  now: Date;
  maxPending: number;
  // Annual pass deal limit (ADR-039), enforced inside the insert's transaction under a per-startup lock. Null: none.
  dealCap: DealCap | null;
  outbox: Outbox;
  audit: Audit;
};

export type ResendInvite = {
  offerId: string;
  inviteId: string;
  tokenHash: string;
  expiresAt: Date;
  now: Date;
  // Resends are refused until last_sent_at is at or before this, and once send_count reaches maxSends.
  cooldownBefore: Date;
  maxSends: number;
  // Built by the repository from the new send number; the caller gives the parts.
  outbox: Omit<Outbox, "idempotencyKey" | "toEmail">;
  audit: Audit;
};

export type AcceptInvite = {
  tokenHash: string;
  emailHash: string;
  now: Date;
  dealId: string;
  creatorId: string;
  actorUserId: string;
  // The deal's first state and the offer's states, read from the machines by the caller.
  dealStatus: string;
  offerFrom: string;
  offerFilledTo: string;
  confirmBy: Date;
  requestId: string;
};

export type NewCreator = { id: string; userId: string; handle: string; displayName: string; adultAttestedAt: Date; requestId: string };

export interface InviteRepository {
  findOffer(offerId: string): Promise<InviteOffer | null>;
  listInvites(offerId: string): Promise<InviteRow[]>;
  findInvite(offerId: string, inviteId: string): Promise<InviteRow | null>;
  findByTokenHash(tokenHash: string): Promise<TokenInvite | null>;
  isSuppressed(emailHash: string): Promise<boolean>;
  findDealByPromo(startupId: string, promoCode: string): Promise<{ dealId: string } | null>;
  // Stores the invite, its outbox row and its audit row in one statement. "cap_reached": the offer
  // already has `maxPending` pending invites. "duplicate": this address already has a pending
  // invite for the offer. Throws nothing for those two.
  createInvite(invite: NewInvite): Promise<"created" | "cap_reached" | "duplicate" | "deals_used">;
  // New token, new expiry, send_count + 1, a new outbox row, an audit row. Null when the invite is
  // not pending, the send cap is reached, or the cooldown has not passed.
  resendInvite(change: ResendInvite): Promise<InviteRow | null>;
  revokeInvite(input: { offerId: string; inviteId: string; now: Date; audit: Audit }): Promise<boolean>;
  // No account: the token is the credential. Both end the invite and clear the stored address.
  declineByToken(input: { tokenHash: string; now: Date; requestId: string }): Promise<boolean>;
  // "I don't know this person": ends the invite and suppresses the address.
  stopByToken(input: { tokenHash: string; now: Date; requestId: string }): Promise<boolean>;
  // One atomic statement: the invite to accepted (still pending, not expired, address matches), a
  // slot taken, the deal created in the first state, audit rows. Null when any of those fails.
  acceptInvite(change: AcceptInvite): Promise<{ dealId: string } | null>;
  // Tick: pending invites past their expiry become expired. Returns their ids.
  blankOutboxPayload(idempotencyKey: string): Promise<void>;
  expirePending(input: { now: Date; limit: number; requestId: string }): Promise<string[]>;
  findUserEmail(userId: string): Promise<string | null>;
  findCreatorByUser(userId: string): Promise<{ id: string } | null>;
  findAdultAttestedAt(userId: string): Promise<Date | null>;
  // Throws UniqueViolation on a taken handle, or when the user already has a profile.
  createCreator(creator: NewCreator): Promise<void>;
}
