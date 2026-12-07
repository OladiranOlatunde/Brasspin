import { DELIVERABLE_SPACING_DAYS } from "@/config/constants";
import { termsSchema } from "@/server/domain/terms";
import { termsHashMatches } from "@/server/domain/terms-hash";
import { transitionDeal } from "@/server/domain/states";
import { makeLinkCode } from "@/server/domain/tracking/link-code";
import type { ApiErrorCode } from "@/server/http/error-response";
import { UniqueViolation } from "@/server/offers/repository";
import { can } from "@/server/policy/can";
import type { ConfirmedDeliverable, DealForConfirm, DealRepository, NewDeliverable } from "@/server/deals/repository";

// The creator confirms the frozen terms (PRD US-05, F-47; R22/ADR-023: only the creator confirms,
// the founder's agreement is the published offer). Tracking links are created here and not at
// accept (R17/ADR-018). When the 72 hours (C-53) pass first, the deal expires and the slot reopens
// with no reliability event.

export type ServiceFailure = {
  ok: false;
  code: ApiErrorCode;
  message: string;
  details?: unknown;
  extra?: Record<string, unknown>;
};
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export type DealServiceDeps = {
  repo: DealRepository;
  now: () => Date;
  newId: () => string;
  randomSuffix: () => string;
};

export type Confirmed = {
  deal_id: string;
  status: string;
  confirmed_at: string;
  deliverables: { deliverable_id: string; seq: number; title: string; due_at: string; code: string }[];
  // False when the deal had already been confirmed: nothing was written.
  created: boolean;
};

const ATTEMPTS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const fail = (code: ApiErrorCode, message: string, extra?: Record<string, unknown>): ServiceFailure => ({
  ok: false,
  code,
  message,
  extra,
});
const ok = <T>(value: T): ServiceResult<T> => ({ ok: true, value });

const viewOf = (
  deal: Pick<DealForConfirm, "dealId" | "status">,
  confirmedAt: Date,
  rows: ConfirmedDeliverable[],
  created: boolean,
): Confirmed => ({
  deal_id: deal.dealId,
  status: deal.status,
  confirmed_at: confirmedAt.toISOString(),
  deliverables: rows.map((row) => ({
    deliverable_id: row.deliverableId,
    seq: row.seq,
    title: row.title,
    due_at: row.dueAt.toISOString(),
    code: row.code,
  })),
  created,
});

export function createDealService(deps: DealServiceDeps) {
  const { repo } = deps;

  async function confirmTerms(userId: string, dealId: string, requestId: string): Promise<ServiceResult<Confirmed>> {
    const deal = await repo.findDealForConfirm(dealId);
    const resource = deal && { creatorUserId: deal.creatorUserId, founderUserId: deal.founderUserId };
    // Not a party: the same answer as no such deal, so deal ids cannot be probed.
    if (!deal || !resource || !can({ id: userId }, "deal:read", resource)) return fail("not_found", "Deal not found.");
    if (!can({ id: userId }, "deal:confirm", resource)) {
      return fail("forbidden", "Only the creator confirms the terms. Your agreement is the published offer.");
    }

    // Double click: a confirmed deal answers with what was made, and writes nothing.
    if (deal.confirmedAt !== null) {
      return ok(viewOf(deal, deal.confirmedAt, await repo.listConfirmedDeliverables(deal.dealId), false));
    }

    const now = deps.now();
    const withinWindow = deal.confirmBy !== null && now.getTime() <= deal.confirmBy.getTime();
    const verdict = transitionDeal(deal.status, "confirm", "creator", { withinConfirmationWindow: withinWindow });
    if (!verdict.ok) {
      if (verdict.reason === "guard_failed") {
        return fail("state_conflict", "The time to confirm these terms has passed. The spot has been reopened.", { allowed: [] });
      }
      return fail("state_conflict", `A deal that is ${deal.status} cannot be confirmed.`, { allowed: [] });
    }

    // INV-13: confirm only the terms that were frozen.
    if (!termsHashMatches(deal.termsSnapshot as never, deal.termsHash, deal.canonVersion)) {
      return fail("internal_error", "The frozen terms could not be verified.");
    }
    const parsed = termsSchema.safeParse(deal.termsSnapshot);
    if (!parsed.success) return fail("internal_error", "The frozen terms could not be read.");
    if (deal.productUrl === null) return fail("internal_error", "The offer has no product link.");

    let collided = 0;
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const rows: NewDeliverable[] = Array.from({ length: parsed.data.deliverablesTotal }, (_, index) => {
        const seq = index + 1;
        return {
          id: deps.newId(),
          seq,
          title: `Deliverable ${seq}`,
          dueAt: new Date(now.getTime() + seq * DELIVERABLE_SPACING_DAYS * DAY_MS),
          linkId: deps.newId(),
          code: makeLinkCode([deal.creatorHandle, deal.offerSlug], deps.randomSuffix()),
          destinationUrl: deal.productUrl as string,
        };
      });
      try {
        const changed = await repo.confirmDeal({
          dealId: deal.dealId,
          from: verdict.from,
          to: verdict.to,
          confirmedAt: now,
          deliverables: rows,
          actorUserId: userId,
          requestId,
        });
        if (changed) {
          const made = rows.map((row) => ({
            deliverableId: row.id,
            seq: row.seq,
            title: row.title,
            dueAt: row.dueAt,
            code: row.code,
          }));
          return ok(viewOf({ dealId: deal.dealId, status: verdict.to }, now, made, true));
        }
        break;
      } catch (error) {
        if (error instanceof UniqueViolation && error.constraint.includes("code")) {
          collided += 1;
          continue;
        }
        throw error;
      }
    }

    if (collided === ATTEMPTS) return fail("internal_error", "The tracking links could not be created. Try again.");

    // Nothing changed: it was confirmed or expired at the same moment. Say what is true now.
    const current = await repo.findDealForConfirm(dealId);
    if (current?.confirmedAt) {
      return ok(viewOf(current, current.confirmedAt, await repo.listConfirmedDeliverables(dealId), false));
    }
    return fail("state_conflict", "The deal changed while it was being confirmed. Check its status and try again.", {
      allowed: [],
    });
  }

  // The 5-minute tick (B8) calls this: every deal whose 72 hours passed unconfirmed expires and
  // its slot is freed. No reliability event is written (US-05).
  async function expireUnconfirmed(requestId: string): Promise<{ expired: string[] }> {
    const verdict = transitionDeal("awaiting_confirmation", "expire_unconfirmed", "tick", {
      confirmationWindowElapsed: true,
    });
    if (!verdict.ok) throw new Error("the deal machine has no expire_unconfirmed transition");
    const expired = await repo.expireUnconfirmed({ from: verdict.from, to: verdict.to, now: deps.now(), requestId });
    return { expired };
  }

  return { confirmTerms, expireUnconfirmed };
}

export type DealService = ReturnType<typeof createDealService>;
export type { ServiceFailure as DealServiceFailure };
