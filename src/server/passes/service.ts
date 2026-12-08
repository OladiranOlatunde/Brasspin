import { COMP_PASS_MAX, PASS_PENDING_EXPIRY_DAYS, PASS_SEAT_HOLD_MINUTES } from "@/config/constants";
import type { DealStatus, PassKind } from "@/server/domain/enums";
import { transitionOffer } from "@/server/domain/states";
import type { ApiErrorCode } from "@/server/http/error-response";
import { CheckoutError, type CheckoutClient } from "@/server/passes/checkout-client";
import { parsePassEvent } from "@/server/passes/events";
import { addMonthsUtc, PASS_CONFIG, passOptions, priceOf, type PassConfig } from "@/server/passes/pricing";
import type { DealCap, PassRepository, PassRow } from "@/server/passes/repository";

// Passes (ADR-035, founder-approved): buying one, receiving the payment webhook, and answering "may
// this startup create a deal here?". No provider name appears in any message a person can read.

export type ServiceFailure = { ok: false; code: ApiErrorCode; message: string; details?: unknown; extra?: Record<string, unknown> };
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export const PROVIDER = "polar";
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

const fail = (code: ApiErrorCode, message: string, details?: unknown): ServiceFailure => ({ ok: false, code, message, details });
const ok = <T>(value: T): ServiceResult<T> => ({ ok: true, value });

export type PassDeps = {
  repo: PassRepository;
  checkout: CheckoutClient;
  products: { campaign: string; founding: string };
  appOrigin: string;
  now: () => Date;
  newId: () => string;
  config?: PassConfig;
};

export type PassView = {
  pass_id: string;
  kind: PassKind;
  status: string;
  price_cents: number;
  deal_limit: number | null;
  offer_id: string | null;
  founding_seat_number: number | null;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

const viewOf = (row: PassRow): PassView => ({
  pass_id: row.id,
  kind: row.kind,
  status: row.status,
  price_cents: row.amountCents,
  deal_limit: row.dealLimit,
  offer_id: row.offerId,
  founding_seat_number: row.foundingSeatNumber,
  starts_at: row.startsAt?.toISOString() ?? null,
  ends_at: row.endsAt?.toISOString() ?? null,
  created_at: row.createdAt.toISOString(),
});

export type WebhookOutcome = "processed" | "duplicate" | "ignored" | "unmatched" | "rejected";

const COMP_REASON_MAX = 200;

// A deal in one of these states has given its slot back (ADR-035 section 2.4), so it is not counted.
const SLOT_FREEING_DEAL_STATUSES: readonly DealStatus[] = ["cancelled", "expired_unconfirmed", "lapsed"];

export function createPassService(deps: PassDeps) {
  const { repo } = deps;
  const config = deps.config ?? PASS_CONFIG;

  async function paymentRequired(message: string, reason: string): Promise<ServiceFailure> {
    const seatsLeft = await repo.seatsLeft(config.annualSeats);
    return fail("payment_required", message, { reason, options: passOptions(seatsLeft, config) });
  }

  async function seats() {
    return { seats_total: config.annualSeats, seats_left: await repo.seatsLeft(config.annualSeats) };
  }

  async function startCheckout(userId: string, kind: PassKind, requestId: string): Promise<ServiceResult<{ pass: PassView; checkout_url: string }>> {
    const startupId = await repo.findStartupIdByOwner(userId);
    if (startupId === null) return fail("forbidden", "Create your startup profile before you buy a pass.");
    const now = deps.now();
    await repo.releaseExpiredHolds(now);

    const id = deps.newId();
    const annual = kind === "founding_annual";
    let outcome = await repo.createPass({
      id,
      startupId,
      kind,
      amountCents: priceOf(kind, config),
      dealLimit: annual ? config.annualMaxDeals : config.campaignMaxDeals,
      seats: annual ? config.annualSeats : null,
      reservedUntil: annual ? new Date(now.getTime() + PASS_SEAT_HOLD_MINUTES * MINUTE_MS) : null,
      now,
      audit: { actorUserId: userId, actorKind: "user", action: "pass.create", requestId },
    });
    // Two founders picked the same seat at once: the database let one through. Look again.
    // Each lost race means another founder took that seat, so at most one retry per seat is ever needed.
    for (let attempt = 0; outcome === "seat_race" && attempt <= config.annualSeats; attempt += 1) {
      outcome = await repo.createPass({
        id, startupId, kind, amountCents: priceOf(kind, config), dealLimit: config.annualMaxDeals, seats: config.annualSeats,
        reservedUntil: new Date(now.getTime() + PASS_SEAT_HOLD_MINUTES * MINUTE_MS), now,
        audit: { actorUserId: userId, actorKind: "user", action: "pass.create", requestId },
      });
    }
    if (outcome === "seats_taken" || outcome === "seat_race") {
      return fail("state_conflict", "All Founding Annual Pass seats are taken.", { reason: "seats_taken" });
    }
    if (outcome === "already_open") {
      return fail("state_conflict", "You already have a Founding Annual Pass in progress or active.", { reason: "pass_already_open" });
    }

    try {
      const created = await deps.checkout.create({
        productId: annual ? deps.products.founding : deps.products.campaign,
        passId: id,
        successUrl: `${deps.appOrigin}/passes/${id}/return`,
      });
      await repo.attachCheckout(id, created.checkoutId);
      const row = await repo.findPass(id);
      return ok({ pass: viewOf(row ?? ({ id, kind, status: "pending_payment" } as PassRow)), checkout_url: created.url });
    } catch (error) {
      await repo.failUnpaid(id, now, { actorUserId: userId, actorKind: "system", action: "pass.checkout_failed", requestId });
      if (error instanceof CheckoutError) return fail("internal_error", "Payment is unavailable right now. Nothing was charged. Try again in a few minutes.");
      throw error;
    }
  }

  async function listPasses(userId: string): Promise<ServiceResult<{ items: PassView[] }>> {
    const startupId = await repo.findStartupIdByOwner(userId);
    if (startupId === null) return ok({ items: [] });
    return ok({ items: (await repo.listPasses(startupId)).map(viewOf) });
  }

  async function getPass(userId: string, passId: string): Promise<ServiceResult<PassView>> {
    const startupId = await repo.findStartupIdByOwner(userId);
    const row = await repo.findPass(passId);
    // Someone else's pass is a 404, the same as a missing one.
    if (!row || startupId === null || row.startupId !== startupId) return fail("not_found", "Pass not found.");
    return ok(viewOf(row));
  }

  // An operator gives a pass for nothing (founder ruling, 7 Dec): active at once, amount 0, one audit row with
  // actor kind operator and the reason. The same limits as a bought pass: seats, one open annual pass, deal limit.
  async function grantComp(input: { startupId: string; kind: PassKind; reason: string; requestId: string }): Promise<ServiceResult<PassView>> {
    const reason = input.reason.trim();
    if (reason.length < 3 || reason.length > COMP_REASON_MAX) {
      return fail("validation_error", `Give a reason of 3 to ${COMP_REASON_MAX} characters.`, [{ field: "reason", rule: "length", message: `3 to ${COMP_REASON_MAX} characters.` }]);
    }
    const now = deps.now();
    const annual = input.kind === "founding_annual";
    const id = deps.newId();
    const outcome = await repo.grantComp({
      id,
      startupId: input.startupId,
      kind: input.kind,
      dealLimit: annual ? config.annualMaxDeals : config.campaignMaxDeals,
      seats: annual ? config.annualSeats : null,
      now,
      endsAt: annual ? addMonthsUtc(now, config.annualMonths) : null,
      reason,
      requestId: input.requestId,
      maxComp: COMP_PASS_MAX,
    });
    if (outcome === "comp_cap_reached") return fail("state_conflict", `No more than ${COMP_PASS_MAX} passes can be given for nothing.`, { reason: "comp_cap_reached" });
    if (outcome === "seats_taken" || outcome === "seat_race") return fail("state_conflict", "All Founding Annual Pass seats are taken.", { reason: "seats_taken" });
    if (outcome === "already_open") return fail("state_conflict", "This startup already has a Founding Annual Pass in progress or active.", { reason: "pass_already_open" });
    const row = await repo.findPass(id);
    return row ? ok(viewOf(row)) : fail("internal_error", "The pass was granted but could not be read back.");
  }

  // Publishing: an active Founding Annual Pass, or a Campaign Pass not yet used for a launch. A
  // Campaign Pass is bound to the offer in the same statement that publishes it.
  async function checkPublish(startupId: string, offer: { id: string; slotsTotal: number | null }): Promise<ServiceResult<{ campaignPassId: string | null }>> {
    const snapshot = await repo.entitlement(startupId, offer.id, deps.now());
    if (snapshot.annual) return ok({ campaignPassId: null });
    const campaign = snapshot.unboundCampaign;
    if (campaign === null) return paymentRequired("Publishing needs a pass.", "no_pass");
    const limit = campaign.dealLimit ?? config.campaignMaxDeals;
    if (offer.slotsTotal !== null && offer.slotsTotal > limit) {
      return fail("validation_error", `A Campaign Pass covers up to ${limit} deals. Lower the number of spots to ${limit} or fewer.`, [
        { field: "slots_total", rule: "pass_limit", message: `Up to ${limit} spots with a Campaign Pass.` },
      ]);
    }
    return ok({ campaignPassId: campaign.id });
  }

  // Creating a deal (an invite sent, an application accepted): checked now, never retroactively against the creator.
  async function checkDeal(input: { startupId: string; offerId: string; slotsTotal: number | null; slotsFilled: number }): Promise<ServiceResult<true>> {
    const snapshot = await repo.entitlement(input.startupId, input.offerId, deps.now());
    if (snapshot.annual) {
      // ADR-039: at most `deal_limit` deals in the pass's months, read from the row so a later config change does
      // not alter a pass already sold. A deal that frees its slot is not counted (ADR-035 section 2.4).
      const limit = snapshot.annual.dealLimit ?? config.annualMaxDeals;
      const held = await repo.countAnnualDeals({
        startupId: input.startupId,
        from: snapshot.annual.startsAt ?? snapshot.annual.createdAt,
        to: snapshot.annual.endsAt ?? deps.now(),
        freeingStatuses: SLOT_FREEING_DEAL_STATUSES,
      });
      if (held >= limit) return paymentRequired(`This pass's ${limit} deals are used.`, "pass_deals_used");
      return ok(true);
    }
    const bound = snapshot.boundCampaign;
    if (bound !== null && bound.offerId === input.offerId) {
      const limit = bound.dealLimit ?? config.campaignMaxDeals;
      if (input.slotsTotal !== null && input.slotsTotal >= limit && input.slotsFilled >= limit) {
        return paymentRequired(`This launch's ${limit} deals are used.`, "pass_deals_used");
      }
      return ok(true);
    }
    return paymentRequired("This offer needs an active pass to start new deals.", "no_pass");
  }

  // The annual deal limit as a value, for the writer to enforce inside its own transaction (checkDeal alone is a
  // read that two simultaneous requests can both pass). Null: no annual pass, so no deal count to guard.
  async function dealCap(startupId: string, offerId: string): Promise<DealCap | null> {
    const snapshot = await repo.entitlement(startupId, offerId, deps.now());
    if (!snapshot.annual) return null;
    return {
      startupId,
      from: snapshot.annual.startsAt ?? snapshot.annual.createdAt,
      to: snapshot.annual.endsAt ?? deps.now(),
      limit: snapshot.annual.dealLimit ?? config.annualMaxDeals,
      freeingStatuses: SLOT_FREEING_DEAL_STATUSES,
    };
  }

  // The payment webhook. The route has already verified the signature and the timestamp.
  async function handleWebhook(eventId: string, payload: Record<string, unknown>, requestId: string): Promise<WebhookOutcome> {
    const now = deps.now();
    const seen = await repo.recordEvent({ provider: PROVIDER, eventId, payload, now });
    if (seen === "seen_processed") return "duplicate";

    const event = parsePassEvent(payload);
    if (event.kind === "ignored") {
      await repo.markEventProcessed(PROVIDER, eventId, now);
      return "ignored";
    }
    const pass = await repo.findForEvent({ passId: event.passId, checkoutId: event.checkoutId, orderId: event.orderId });
    // Not ours, or ahead of our own record of the checkout: left unprocessed so the INV-07 sweep sees it.
    if (pass === null) return "unmatched";
    const audit = { actorUserId: null, actorKind: "webhook" as const, action: "pass.webhook", requestId };

    let outcome: WebhookOutcome = "processed";
    if (event.kind === "refunded") {
      const pause = transitionOffer("live", "pause", "webhook");
      if (!pause.ok) throw new Error("the offer machine has no webhook pause");
      if (pass.polarOrderId !== null && pass.polarOrderId !== event.orderId) {
        // The refund is for a payment we rejected as a duplicate. The pass the first order paid for stays.
        await repo.recordProblem(pass, "pass.refund_other_order_ignored", { order_id: event.orderId }, requestId);
      } else {
        await repo.refund(pass, { orderId: event.orderId, now, offerFrom: pause.from, offerTo: pause.to, audit });
      }
    } else if (pass.status === "refunded") {
      // The refund arrived first. A refunded pass is never brought back by an older payment event.
      await repo.recordProblem(pass, "pass.paid_after_refund_ignored", { order_id: event.orderId }, requestId);
    } else if (pass.status === "active" && pass.polarOrderId !== null && pass.polarOrderId !== event.orderId) {
      await repo.recordProblem(pass, "pass.duplicate_payment", { order_id: event.orderId, refund_due: true }, requestId);
      outcome = "rejected";
    } else if (event.amountCents !== pass.amountCents) {
      // Charged an amount other than the price in config: a billing error. Nothing is granted.
      await repo.recordProblem(pass, "pass.amount_mismatch", { order_id: event.orderId, expected_cents: pass.amountCents, got_cents: event.amountCents, refund_due: true }, requestId);
      outcome = "rejected";
    } else {
      const result = await repo.activate(pass, {
        orderId: event.orderId,
        checkoutId: event.checkoutId,
        amountCents: event.amountCents,
        now,
        endsAt: pass.kind === "founding_annual" ? addMonthsUtc(now, config.annualMonths) : null,
        seats: config.annualSeats,
        audit,
      });
      if (result === "no_seat") {
        // The hold lapsed and the seat was sold on: a billing error, refunded by an operator for now.
        await repo.recordProblem(pass, "pass.refund_due", { order_id: event.orderId, reason: "seat_gone" }, requestId);
        outcome = "rejected";
      } else if (result === "not_payable") {
        await repo.recordProblem(pass, "pass.payment_not_applied", { order_id: event.orderId, status: pass.status }, requestId);
        outcome = "rejected";
      }
    }
    await repo.markEventProcessed(PROVIDER, eventId, now);
    return outcome;
  }

  // Tick: stale checkouts fail (their seats free up); a Founding Annual Pass past its end becomes ended.
  async function reconcile(limit: number, requestId: string): Promise<{ released: number; failed: number; ended: number }> {
    const now = deps.now();
    // Seat holds that ran out (30 minutes), then Campaign checkouts nobody paid, then passes past their 12 months.
    const released = await repo.releaseExpiredHolds(now);
    const failed = await repo.failStalePending({ now, pendingBefore: new Date(now.getTime() - PASS_PENDING_EXPIRY_DAYS * DAY_MS), limit, requestId });
    const ended = await repo.endExpired({ now, limit, requestId });
    return { released, failed: failed.length, ended: ended.length };
  }

  // Publishes the offer under the pass chosen by checkPublish.
  async function publishUnderPass(input: { offerId: string; from: string; to: string; campaignPassId: string | null; userId: string; requestId: string }): Promise<boolean> {
    return repo.publishUnderPass({
      offerId: input.offerId,
      from: input.from,
      to: input.to,
      campaignPassId: input.campaignPassId,
      audit: { actorUserId: input.userId, requestId: input.requestId },
      now: deps.now(),
    });
  }

  return { seats, startCheckout, listPasses, getPass, grantComp, checkPublish, checkDeal, dealCap, handleWebhook, reconcile, publishUnderPass };
}

export type PassService = ReturnType<typeof createPassService>;
