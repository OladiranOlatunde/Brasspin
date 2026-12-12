import type { PassKind, PassStatus } from "@/server/domain/enums";

// What the passes service needs from storage (ADR-035). Money is integer cents. Statuses are
// passed in from the state helpers; no SQL here names a status the service did not hand over.

export type PassRow = {
  id: string;
  startupId: string;
  kind: PassKind;
  status: PassStatus;
  amountCents: number;
  dealLimit: number | null;
  offerId: string | null;
  foundingSeatNumber: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  reservedUntil: Date | null;
  polarCheckoutId: string | null;
  polarOrderId: string | null;
  paidAt: Date | null;
  refundedAt: Date | null;
  createdAt: Date;
};

export type Audit = { actorUserId: string | null; actorKind: "user" | "system" | "webhook"; action: string; requestId: string };

export type NewPass = {
  id: string;
  startupId: string;
  kind: PassKind;
  amountCents: number;
  dealLimit: number | null;
  // Founding Annual: how many seats exist, and how long a seat is held. Null for a Campaign Pass.
  seats: number | null;
  reservedUntil: Date | null;
  now: Date;
  audit: Audit;
};

export type CompGrant = {
  id: string;
  startupId: string;
  kind: PassKind;
  dealLimit: number;
  // Founding Annual: how many seats exist. Null for a Campaign Pass.
  seats: number | null;
  now: Date;
  // Founding Annual: the end of cover. Null for a Campaign Pass.
  endsAt: Date | null;
  reason: string;
  requestId: string;
  // The most passes ever given for nothing (COMP_PASS_MAX).
  maxComp: number;
};

// The annual deal limit as a value, for a writer that enforces it inside its own transaction.
export type DealCap = { startupId: string; from: Date; to: Date; limit: number; freeingStatuses: readonly string[] };

export type CompOutcome = "granted" | "comp_cap_reached" | "seats_taken" | "already_open" | "seat_race";

export type NewPassOutcome = "created" | "seats_taken" | "already_open" | "seat_race";

export type PaymentFacts = {
  orderId: string;
  checkoutId: string | null;
  amountCents: number | null;
  now: Date;
  // Founding Annual: the end of cover, set when it becomes active.
  endsAt: Date | null;
  seats: number;
  audit: Audit;
};

export type ActivateOutcome = "activated" | "already_active" | "no_seat" | "not_payable";

export type RefundFacts = {
  orderId: string | null;
  now: Date;
  // The offer machine's pause transition, passed in so no status literal lives in SQL.
  offerFrom: string;
  offerTo: string;
  audit: Audit;
};

export type WebhookEventStatus = "new" | "seen_unprocessed" | "seen_processed";

export type EntitlementSnapshot = {
  annual: PassRow | null;
  // An active Campaign Pass not yet bound to an offer.
  unboundCampaign: PassRow | null;
  // The pass bound to this offer, if a Campaign Pass.
  boundCampaign: PassRow | null;
};

export type PublishBinding = {
  offerId: string;
  // The offer machine's publish transition, passed in so no status literal lives in SQL.
  from: string;
  to: string;
  // Campaign only: the pass to bind to the offer in the same statement. Null under a Founding Annual Pass.
  campaignPassId: string | null;
  audit: { actorUserId: string; requestId: string };
  now: Date;
};

export interface PassRepository {
  findStartupIdByOwner(userId: string): Promise<string | null>;
  listPasses(startupId: string): Promise<PassRow[]>;
  findPass(passId: string): Promise<PassRow | null>;
  seatsLeft(seats: number): Promise<number>;
  // Frees seats held by checkouts nobody paid within the hold. Idempotent.
  releaseExpiredHolds(now: Date): Promise<number>;
  createPass(input: NewPass): Promise<NewPassOutcome>;
  // An operator gives a pass for nothing: active at once, amount 0, with one audit row (actor kind operator).
  grantComp(input: CompGrant): Promise<CompOutcome>;
  attachCheckout(passId: string, checkoutId: string): Promise<boolean>;
  // A checkout that could not be created: the pass fails and its seat is free again.
  failUnpaid(passId: string, now: Date, audit: Audit): Promise<boolean>;

  // Webhook handling.
  recordEvent(input: { provider: string; eventId: string; payload: Record<string, unknown>; now: Date }): Promise<WebhookEventStatus>;
  markEventProcessed(provider: string, eventId: string, now: Date): Promise<void>;
  findForEvent(input: { passId: string | null; checkoutId: string | null; orderId: string | null }): Promise<PassRow | null>;
  activate(pass: PassRow, facts: PaymentFacts): Promise<ActivateOutcome>;
  refund(pass: PassRow, facts: RefundFacts): Promise<boolean>;
  // A payment that cannot be honoured (no seat left, wrong amount): recorded for an operator, nothing changes.
  recordProblem(pass: PassRow, action: string, detail: Record<string, unknown>, requestId: string): Promise<void>;

  // Entitlement.
  entitlement(startupId: string, offerId: string | null, now: Date): Promise<EntitlementSnapshot>;
  // Deals held under an annual pass (ADR-039): deals of the startup created inside the pass window whose status
  // is not one of `freeingStatuses`, plus the invites it has sent that wait for an answer (each will become a deal).
  countAnnualDeals(input: { startupId: string; from: Date; to: Date; freeingStatuses: readonly string[] }): Promise<number>;
  // Binds the pass (Campaign) and publishes the offer in one statement. Null: nothing changed.
  publishUnderPass(input: PublishBinding): Promise<boolean>;

  // Tick.
  failStalePending(input: { now: Date; pendingBefore: Date; limit: number; requestId: string }): Promise<string[]>;
  endExpired(input: { now: Date; limit: number; requestId: string }): Promise<string[]>;
}
