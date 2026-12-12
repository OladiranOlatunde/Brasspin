import {
  INVITE_MAX_PENDING_PER_OFFER,
  INVITE_MAX_SENDS,
  INVITE_RESEND_COOLDOWN_MINUTES,
  INVITE_TTL_DAYS,
  TERMS_CONFIRM_HOURS,
} from "@/config/constants";
import type { AcceptInviteInput, CreateInviteInput } from "@/server/domain/invite-input";
import { issuesToDetails, type ValidationDetail } from "@/server/domain/offer-input";
import { DEAL_INITIAL_STATE, transitionOffer } from "@/server/domain/states";
import { unverifiedSourceIssues } from "@/server/domain/settlement/verified-source";
import { termsSchema, validateOfferTerms } from "@/server/domain/terms";
import { freezeTerms } from "@/server/domain/terms-hash";
import type { ApiErrorCode } from "@/server/http/error-response";
import type { InviteRepository, InviteRow, TokenInvite } from "@/server/invites/repository";
import { plannedDeliverables } from "@/server/domain/deliverable-plan";
import { hashInviteeEmail, hashInviteToken, looksLikeInviteToken, maskEmail, sealInviteToken } from "@/server/invites/token";
import { UniqueViolation } from "@/server/offers/repository";
import { slugify } from "@/server/offers/slug";
import type { PassService } from "@/server/passes/service";
import { can } from "@/server/policy/can";

// The invite workflow (ADR-038, proposed; founder decisions of 5 Dec 2026). The founder invites an
// address to a live offer; the creator opens the link, signs in as that address, and accepts. Only
// the accept creates a deal, through the same first state as an accepted application (R22: the
// creator still confirms the terms). An invite that is not accepted never creates a deal.

export type ServiceFailure = {
  ok: false;
  code: ApiErrorCode;
  message: string;
  details?: unknown;
  extra?: Record<string, unknown>;
};
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export type InviteServiceDeps = {
  repo: InviteRepository;
  now: () => Date;
  newId: () => string;
  newToken: () => string;
  // The key for the invitee-address hash (INVITE_HASH_SECRET).
  hashSecret: string;
  randomSuffix: () => string;
  // Passes (ADR-035): a new invite is a deal about to be created, so the founder needs an entitlement
  // now. Checked here, never at accept, so a creator is not penalised for a pass that lapsed.
  passes?: Pick<PassService, "checkDeal"> & Partial<Pick<PassService, "dealCap">>;
};

export type InviteView = {
  invite_id: string;
  status: string;
  invitee_email: string | null;
  expires_at: string;
  send_count: number;
  max_sends: number;
  created_at: string;
  // Whether the email was handed to the sender: "pending", "sent", "failed", "not_sent" (suppressed or
  // withdrawn before sending) or "unknown" (no record). "Sent" means submitted, never "read" or "delivered".
  delivery_state: DeliveryState;
  // The deal this invite became, once the creator accepted.
  accepted_deal_id: string | null;
};

export type AcceptedInviteView = {
  state: "accepted";
  startup_name: string;
  offer_title: string | null;
  accepted_deal_id: string;
};

export type DeliveryState = "pending" | "sent" | "failed" | "not_sent" | "unknown";

// Only the response to creating or resending an invite carries the link, once: the token is stored hashed,
// so it cannot be shown again. The path is private; never log it, put it in analytics or a referrer.
export type InviteWithLink = InviteView & { private_link_path: string };

export type TokenView = {
  state: "open";
  startup_name: string;
  // The founder's name as their account has it; null when none is set.
  founder_name: string | null;
  // One entry per deliverable in the frozen terms. Due dates start when the creator confirms the terms, so they
  // are given as days after that, never as a calendar date.
  deliverables: { seq: number; title: string; due_in_days: number }[];
  // The offer's usage rights as the offer reads now (the frozen terms hold the money terms only).
  usage_rights: Record<string, unknown> | null;
  // When the creator is paid, as the offer reads now ("on_completion" or a batch schedule). The founder pays the creator directly.
  payment_schedule: string;
  offer_title: string | null;
  founder_note: string | null;
  terms_hash: string;
  terms: Record<string, unknown>;
  expires_at: string;
  // The address the invitation was sent to, masked ("j***@example.com").
  invited_address: string | null;
  // False when the offer cannot take another creator right now (paused, or every spot filled).
  open: boolean;
};

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const MINUTE_MS = 60_000;
const HANDLE_BASE_MAX = 25;

const fail = (code: ApiErrorCode, message: string, details?: unknown, extra?: Record<string, unknown>): ServiceFailure => ({
  ok: false,
  code,
  message,
  details,
  extra,
});
const ok = <T>(value: T): ServiceResult<T> => ({ ok: true, value });
const invalid = (field: string, rule: string, message: string): ServiceFailure =>
  fail("validation_error", message, [{ field, rule, message } satisfies ValidationDetail]);

// One answer for a token that is unknown, expired, used, declined or revoked, so a visitor cannot
// tell which (ADR-038 section 2.3).
const NOT_OPEN = "This invitation is no longer open.";
const notOpen = (): ServiceFailure => fail("not_found", NOT_OPEN);

function handleCandidate(displayName: string, attempt: number, suffix: string): string {
  const base = slugify(displayName, "creator").slice(0, HANDLE_BASE_MAX).replace(/-+$/g, "");
  return attempt === 0 && base.length >= 3 ? base : `${base}-${suffix}`;
}

const DELIVERY_STATES: Record<string, DeliveryState> = { queued: "pending", sent: "sent", failed: "failed", suppressed: "not_sent" };

const viewOf = (row: InviteRow): InviteView => ({
  invite_id: row.id,
  status: row.status,
  invitee_email: row.inviteeEmail,
  expires_at: row.expiresAt.toISOString(),
  send_count: row.sendCount,
  max_sends: INVITE_MAX_SENDS,
  created_at: row.createdAt.toISOString(),
  delivery_state: row.deliveryStatus === null ? "unknown" : (DELIVERY_STATES[row.deliveryStatus] ?? "unknown"),
  accepted_deal_id: row.acceptedDealId,
});

export function createInviteService(deps: InviteServiceDeps) {
  const { repo } = deps;
  const emailHash = (email: string) => hashInviteeEmail(deps.hashSecret, email);

  // The founder's side: the offer must exist and be theirs. Anyone else gets the same 404 as a
  // missing offer, so ids cannot be probed.
  async function ownedOffer(userId: string, offerId: string) {
    const offer = await repo.findOffer(offerId);
    if (!offer || !can({ id: userId }, "invite:manage", { ownerUserId: offer.ownerUserId })) return null;
    return offer;
  }

  async function createInvite(userId: string, offerId: string, input: CreateInviteInput, requestId: string): Promise<ServiceResult<InviteWithLink>> {
    const offer = await ownedOffer(userId, offerId);
    if (!offer) return fail("not_found", "Offer not found.");
    if (offer.status !== "live") {
      return fail("state_conflict", "Only a live offer can invite creators. Publish it first.", undefined, { allowed: [] });
    }
    if (deps.passes) {
      const entitled = await deps.passes.checkDeal({ startupId: offer.startupId, offerId: offer.offerId, slotsTotal: offer.slotsTotal, slotsFilled: offer.slotsFilled });
      if (!entitled.ok) return entitled;
    }
    if (offer.slotsTotal === null || offer.slotsFilled >= offer.slotsTotal) {
      return fail("state_conflict", "All spots are filled.", undefined, { allowed: [] });
    }

    // The terms about to be frozen must be settleable: the same checks as accepting an application.
    if (offer.deliverableType === null) {
      return fail("validation_error", "The offer's terms are not valid.", [
        { field: "deliverable_type", rule: "required", message: "The offer has no deliverable type." },
      ]);
    }
    const parsed = termsSchema.safeParse(offer.terms);
    if (!parsed.success) return fail("validation_error", "The offer's terms are not valid.", issuesToDetails(parsed.error));
    const issues = validateOfferTerms({ terms: parsed.data, deliverableType: offer.deliverableType, commercialSource: offer.commercialSource });
    // Founder ruling (8 Dec 2026, OQ-S4): do not invite a creator onto terms that pay on a metric with no
    // verified source. Listed first so the stable rule is always in the answer.
    const blocked = [...unverifiedSourceIssues(parsed.data), ...issues];
    if (blocked.length > 0) return fail("validation_error", blocked[0]?.message ?? "The terms are not valid.", blocked);

    if (offer.usesPromoCodes && input.promo_code === null) {
      return invalid("promo_code", "required", "Enter the promo code you created for this creator.");
    }
    if (!offer.usesPromoCodes && input.promo_code !== null) {
      return invalid("promo_code", "not_used", "This offer does not use promo codes.");
    }
    if (input.promo_code !== null && (await repo.findDealByPromo(offer.startupId, input.promo_code))) {
      return invalid("promo_code", "taken", "That promo code is already used on another of your deals.");
    }

    const email = input.email.trim().toLowerCase();
    const hash = emailHash(email);
    // Neutral on purpose: it does not say whether the address asked to be left alone.
    if (await repo.isSuppressed(hash)) return invalid("email", "cannot_receive", "This address can't receive invitations.");

    const now = deps.now();
    const frozen = freezeTerms(parsed.data);
    const id = deps.newId();
    const token = deps.newToken();
    const expiresAt = new Date(now.getTime() + INVITE_TTL_DAYS * DAY_MS);
    const outcome = await repo.createInvite({
      id,
      offerId: offer.offerId,
      startupId: offer.startupId,
      createdByUserId: userId,
      email,
      emailHash: hash,
      tokenHash: hashInviteToken(token),
      expiresAt,
      termsSnapshot: frozen.snapshot,
      termsHash: frozen.hash,
      canonVersion: frozen.canonVersion,
      promoCode: input.promo_code,
      founderNote: input.note,
      now,
      maxPending: INVITE_MAX_PENDING_PER_OFFER,
      dealCap: deps.passes?.dealCap ? await deps.passes.dealCap(offer.startupId, offer.offerId) : null,
      // The email lane sends this. The token travels to it sealed (AES-256-GCM, see token.ts); the sender
      // opens it, sends, and blanks the payload. Expiry and revoke blank it too.
      outbox: {
        idempotencyKey: `invite:${id}:send:1`,
        toEmail: email,
        template: "invite.send",
        payload: { invite_id: id, token_sealed: sealInviteToken(deps.hashSecret, token), expires_at: expiresAt.toISOString(), startup_name: offer.startupName, offer_title: offer.title, founder_note: input.note },
      },
      audit: { actorUserId: userId, actorKind: "user", action: "invite.create", requestId },
    });
    if (outcome === "deals_used") {
      // Lost the race for the last deal. The winner has committed, so the pass check now gives the 402 with its options.
      const entitled = deps.passes ? await deps.passes.checkDeal({ startupId: offer.startupId, offerId: offer.offerId, slotsTotal: offer.slotsTotal, slotsFilled: offer.slotsFilled }) : null;
      return entitled && !entitled.ok ? entitled : fail("state_conflict", "This pass's deals are used.", undefined, { allowed: [] });
    }
    if (outcome === "cap_reached") {
      return fail("state_conflict", `This offer already has ${INVITE_MAX_PENDING_PER_OFFER} pending invitations. Revoke one or wait for a reply.`, undefined, { allowed: ["revoke"] });
    }
    if (outcome === "duplicate") {
      return fail("state_conflict", "This address already has a pending invitation for this offer.", undefined, { allowed: ["resend", "revoke"] });
    }
    return ok({
      invite_id: id,
      status: "pending",
      invitee_email: email,
      expires_at: expiresAt.toISOString(),
      send_count: 1,
      max_sends: INVITE_MAX_SENDS,
      created_at: now.toISOString(),
      delivery_state: "pending",
      accepted_deal_id: null,
      private_link_path: `/invite/${token}`,
    });
  }

  async function listInvites(userId: string, offerId: string): Promise<ServiceResult<{ items: InviteView[] }>> {
    const offer = await ownedOffer(userId, offerId);
    if (!offer) return fail("not_found", "Offer not found.");
    return ok({ items: (await repo.listInvites(offerId)).map(viewOf) });
  }

  async function resendInvite(userId: string, offerId: string, inviteId: string, requestId: string): Promise<ServiceResult<InviteWithLink>> {
    const offer = await ownedOffer(userId, offerId);
    if (!offer) return fail("not_found", "Offer not found.");
    const invite = await repo.findInvite(offerId, inviteId);
    if (!invite) return fail("not_found", "Invitation not found.");
    if (invite.status !== "pending") {
      return fail("state_conflict", `An invitation that is ${invite.status} cannot be sent again.`, undefined, { allowed: [] });
    }
    if (invite.sendCount >= INVITE_MAX_SENDS) {
      return fail("state_conflict", `This invitation has been sent ${INVITE_MAX_SENDS} times already. Revoke it and send a new one.`, undefined, { allowed: ["revoke"] });
    }
    const now = deps.now();
    const readyAt = new Date(invite.lastSentAt.getTime() + INVITE_RESEND_COOLDOWN_MINUTES * MINUTE_MS);
    if (readyAt.getTime() > now.getTime()) {
      return fail("rate_limited", `You can send this again in ${Math.ceil((readyAt.getTime() - now.getTime()) / MINUTE_MS)} minutes.`, undefined, {
        retry_after_seconds: Math.ceil((readyAt.getTime() - now.getTime()) / 1000),
      });
    }
    // The address may have opted out through another founder's invitation since this one was sent.
    if (invite.inviteeEmail && (await repo.isSuppressed(emailHash(invite.inviteeEmail.trim().toLowerCase())))) {
      return fail("state_conflict", "This address can't receive invitations. Revoke this one.", undefined, { allowed: ["revoke"] });
    }
    const token = deps.newToken();
    const expiresAt = new Date(now.getTime() + INVITE_TTL_DAYS * DAY_MS);
    const moved = await repo.resendInvite({
      offerId,
      inviteId,
      tokenHash: hashInviteToken(token),
      expiresAt,
      now,
      cooldownBefore: new Date(now.getTime() - INVITE_RESEND_COOLDOWN_MINUTES * MINUTE_MS),
      maxSends: INVITE_MAX_SENDS,
      outbox: {
        template: "invite.send",
        payload: { invite_id: inviteId, token_sealed: sealInviteToken(deps.hashSecret, token), expires_at: expiresAt.toISOString(), startup_name: offer.startupName, offer_title: offer.title, founder_note: invite.founderNote },
      },
      audit: { actorUserId: userId, actorKind: "user", action: "invite.resend", requestId },
    });
    if (!moved) return fail("state_conflict", "The invitation changed while it was being sent. Check its status and try again.", undefined, { allowed: [] });
    return ok({ ...viewOf(moved), private_link_path: `/invite/${token}` });
  }

  async function revokeInvite(userId: string, offerId: string, inviteId: string, requestId: string): Promise<ServiceResult<InviteView>> {
    const offer = await ownedOffer(userId, offerId);
    if (!offer) return fail("not_found", "Offer not found.");
    const invite = await repo.findInvite(offerId, inviteId);
    if (!invite) return fail("not_found", "Invitation not found.");
    // Double click: revoking a revoked invitation is the same answer.
    if (invite.status === "revoked") return ok(viewOf(invite));
    if (invite.status !== "pending") {
      return fail("state_conflict", `An invitation that is ${invite.status} cannot be revoked.`, undefined, { allowed: [] });
    }
    const done = await repo.revokeInvite({
      offerId,
      inviteId,
      now: deps.now(),
      audit: { actorUserId: userId, actorKind: "user", action: "invite.revoke", requestId },
    });
    if (!done) return fail("state_conflict", "The invitation changed while it was being revoked. Check its status and try again.", undefined, { allowed: [] });
    return ok({ ...viewOf(invite), status: "revoked", invitee_email: null });
  }

  // ---- the creator's side: the token is the credential ----

  async function openInvite(token: string): Promise<TokenInvite | null> {
    if (!looksLikeInviteToken(token)) return null;
    const invite = await repo.findByTokenHash(hashInviteToken(token));
    if (!invite || invite.status !== "pending" || invite.expiresAt.getTime() <= deps.now().getTime()) return null;
    return invite;
  }

  // The address a sign-in link may go to for this token: the one locked on the invite row, and only while the
  // invite is open and the address is not suppressed. Null for every other case, which the caller must not tell apart.
  async function signinTarget(token: string): Promise<string | null> {
    // Same lookup for a malformed token as for a real one, so the work does not reveal the shape check.
    const found = await repo.findByTokenHash(hashInviteToken(token));
    const open = found !== null && looksLikeInviteToken(token) && found.status === "pending" && found.expiresAt.getTime() > deps.now().getTime();
    if (!open || found.inviteeEmail === null) return null;
    return (await repo.isSuppressed(found.inviteeEmailHash)) ? null : found.inviteeEmail;
  }

  // The creator's preview. Open invites show the work and the terms. An accepted invite shows only a pointer to
  // the deal, and only to the signed-in creator who accepted it; everyone else gets the same "not open" answer.
  async function viewInvite(token: string, viewerUserId: string | null = null): Promise<ServiceResult<TokenView | AcceptedInviteView>> {
    if (viewerUserId !== null && looksLikeInviteToken(token)) {
      const found = await repo.findByTokenHash(hashInviteToken(token));
      if (found && found.status === "accepted" && found.acceptedDealId !== null && found.acceptedByUserId === viewerUserId) {
        return ok({ state: "accepted", startup_name: found.startupName, offer_title: found.offerTitle, accepted_deal_id: found.acceptedDealId });
      }
    }
    const invite = await openInvite(token);
    if (!invite) return notOpen();
    const total = Number((invite.termsSnapshot as { deliverablesTotal?: unknown }).deliverablesTotal);
    return ok({
      state: "open",
      founder_name: invite.founderName,
      deliverables: Number.isSafeInteger(total) && total > 0 ? plannedDeliverables(total).map((d) => ({ seq: d.seq, title: d.title, due_in_days: d.dueInDays })) : [],
      usage_rights: invite.usageRights,
      payment_schedule: invite.paymentSchedule,
      startup_name: invite.startupName,
      offer_title: invite.offerTitle,
      founder_note: invite.founderNote,
      terms_hash: invite.termsHash,
      terms: invite.termsSnapshot,
      expires_at: invite.expiresAt.toISOString(),
      invited_address: invite.inviteeEmail === null ? null : maskEmail(invite.inviteeEmail),
      open: invite.offerStatus === "live" && invite.slotsTotal !== null && invite.slotsFilled < invite.slotsTotal,
    });
  }

  async function declineInvite(token: string, requestId: string): Promise<ServiceResult<{ status: string }>> {
    if (!looksLikeInviteToken(token)) return notOpen();
    const done = await repo.declineByToken({ tokenHash: hashInviteToken(token), now: deps.now(), requestId });
    return done ? ok({ status: "declined" }) : notOpen();
  }

  async function stopInvites(token: string, requestId: string): Promise<ServiceResult<{ status: string }>> {
    if (!looksLikeInviteToken(token)) return notOpen();
    const done = await repo.stopByToken({ tokenHash: hashInviteToken(token), now: deps.now(), requestId });
    return done ? ok({ status: "declined" }) : notOpen();
  }

  async function ensureCreator(userId: string, input: AcceptInviteInput, requestId: string): Promise<ServiceResult<string>> {
    const existing = await repo.findCreatorByUser(userId);
    if (existing) return ok(existing.id);
    if (input.display_name === null || input.display_name === undefined) {
      return invalid("display_name", "required", "Add the name you want founders to see.");
    }
    const attested = await repo.findAdultAttestedAt(userId);
    if (attested === null && input.adult_attested !== true) {
      return invalid("adult_attested", "required", "You must confirm you are 18 or older.");
    }
    const now = deps.now();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const id = deps.newId();
      try {
        await repo.createCreator({
          id,
          userId,
          handle: handleCandidate(input.display_name, attempt, deps.randomSuffix()),
          displayName: input.display_name,
          adultAttestedAt: attested ?? now,
          requestId,
        });
        return ok(id);
      } catch (error) {
        if (!(error instanceof UniqueViolation)) throw error;
        // A taken handle, or a parallel accept by the same user that made the profile first.
        const made = await repo.findCreatorByUser(userId);
        if (made) return ok(made.id);
      }
    }
    return fail("internal_error", "Could not save your profile. Try again.");
  }

  async function acceptInvite(
    userId: string,
    token: string,
    input: AcceptInviteInput,
    requestId: string,
  ): Promise<ServiceResult<{ deal_id: string; created: boolean }>> {
    if (!looksLikeInviteToken(token)) return notOpen();
    const tokenHash = hashInviteToken(token);
    const invite = await repo.findByTokenHash(tokenHash);
    if (!invite) return notOpen();

    // Replay: the same person pressing Accept twice gets their deal back. Anyone else is told the
    // invitation is closed, the same as any used token.
    if (invite.status === "accepted") {
      if (invite.acceptedByUserId === userId && invite.acceptedDealId) return ok({ deal_id: invite.acceptedDealId, created: false });
      return notOpen();
    }
    const now = deps.now();
    if (invite.status !== "pending" || invite.expiresAt.getTime() <= now.getTime()) return notOpen();

    // The address lock: the signed-in user's verified address must be the one invited.
    const email = await repo.findUserEmail(userId);
    if (email === null || emailHash(email) !== invite.inviteeEmailHash) {
      return fail(
        "forbidden",
        `This invitation was sent to ${invite.inviteeEmail === null ? "another address" : maskEmail(invite.inviteeEmail)}. Sign in with that address to accept it.`,
      );
    }

    // The offer can take the creator (the same checks as accepting an application).
    const fill = transitionOffer("live", "fill", "system", { allSlotsFilled: true });
    if (!fill.ok) return fail("internal_error", "The offer cannot take another creator.");
    if (invite.offerStatus !== fill.from) {
      return fail("state_conflict", "This offer is not open for new creators right now. Try again later.", undefined, { allowed: [] });
    }
    if (invite.slotsTotal === null || invite.slotsFilled >= invite.slotsTotal) {
      return fail("state_conflict", "All spots are filled.", undefined, { allowed: [] });
    }

    // Founder ruling (8 Dec 2026, OQ-S4): the frozen terms cannot become a deal while they pay on a metric
    // with no verified source. After the replay branch above, so a deal already accepted is untouched.
    // Before ensureCreator, so a refusal leaves no creator profile behind.
    const frozen = termsSchema.safeParse(invite.termsSnapshot);
    if (frozen.success) {
      const unverified = unverifiedSourceIssues(frozen.data);
      if (unverified.length > 0) return fail("validation_error", unverified[0]?.message ?? "The terms use an unverified metric.", unverified);
    }

    const creator = await ensureCreator(userId, input, requestId);
    if (!creator.ok) return creator;

    const dealId = deps.newId();
    let accepted: { dealId: string } | null;
    try {
      accepted = await repo.acceptInvite({
        tokenHash,
        emailHash: invite.inviteeEmailHash,
        now,
        dealId,
        creatorId: creator.value,
        actorUserId: userId,
        dealStatus: DEAL_INITIAL_STATE.inviteAccepted,
        offerFrom: fill.from,
        offerFilledTo: fill.to,
        confirmBy: new Date(now.getTime() + TERMS_CONFIRM_HOURS * HOUR_MS),
        requestId,
      });
    } catch (error) {
      if (error instanceof UniqueViolation && error.constraint.includes("promo")) {
        return invalid("promo_code", "taken", "The promo code on this invitation is already used on another deal. Ask the founder to send a new one.");
      }
      throw error;
    }
    if (accepted) return ok({ deal_id: accepted.dealId, created: true });

    // Nothing changed: somebody got there first, or the offer filled. Say what is true now.
    const now2 = await repo.findByTokenHash(tokenHash);
    if (now2?.status === "accepted" && now2.acceptedByUserId === userId && now2.acceptedDealId) {
      return ok({ deal_id: now2.acceptedDealId, created: false });
    }
    if (now2 && now2.status === "pending" && now2.slotsTotal !== null && now2.slotsFilled >= now2.slotsTotal) {
      return fail("state_conflict", "All spots are filled.", undefined, { allowed: [] });
    }
    return notOpen();
  }

  // Tick: the invites nobody answered in 7 days become expired. No deal exists to cancel.
  async function expirePending(limit: number, requestId: string): Promise<string[]> {
    return repo.expirePending({ now: deps.now(), limit, requestId });
  }

  return { createInvite, listInvites, resendInvite, revokeInvite, viewInvite, signinTarget, declineInvite, stopInvites, acceptInvite, expirePending };
}

export type InviteService = ReturnType<typeof createInviteService>;
export type { ServiceFailure as InviteServiceFailure };
