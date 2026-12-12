import { ACKNOWLEDGEMENT_WINDOW_DAYS, SUPPORT_EMAIL, TICK_BATCH_SIZE } from "@/config/constants";
import type { DisputeInput } from "@/server/domain/dispute-input";
import { buildReceipt } from "@/server/domain/receipt";
import { transitionDeal } from "@/server/domain/states";
import type { ApiErrorCode } from "@/server/http/error-response";
import { can } from "@/server/policy/can";
import type { AcknowledgementRepository, DealForAcknowledgement } from "@/server/acknowledgement/repository";

// The creator answers a payment the founder marked as sent (PRD 10.5.3, 10.5.5, US-11): acknowledge
// or dispute, inside 7 days. After that the tick closes the deal as completed_unacknowledged, with
// no receipt (founder ruling 1). Acknowledging issues the receipt in the same statement. The platform does not hold, move or decide money (ruling 11).

export type ServiceFailure = { ok: false; code: ApiErrorCode; message: string; details?: unknown; extra?: Record<string, unknown> };
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export type AcknowledgementServiceDeps = {
  repo: AcknowledgementRepository;
  now: () => Date;
};

export type Answered = { deal_id: string; status: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_MS = ACKNOWLEDGEMENT_WINDOW_DAYS * DAY_MS;

const fail = (code: ApiErrorCode, message: string, extra?: Record<string, unknown>): ServiceFailure => ({ ok: false, code, message, extra });

// Within the window while the deal was marked paid strictly less than 7 days ago; at exactly
// 7 days it has elapsed. The two are exact complements, so a deal is never both.
export const windowCutoff = (now: Date) => new Date(now.getTime() - WINDOW_MS);
const within = (paidAt: Date | null, now: Date) => paidAt !== null && paidAt.getTime() > windowCutoff(now).getTime();

export function createAcknowledgementService(deps: AcknowledgementServiceDeps) {
  const { repo } = deps;

  async function answer(
    userId: string,
    dealId: string,
    requestId: string,
    event: "acknowledge" | "dispute",
    input: { reason: string | null; note: string | null },
  ): Promise<ServiceResult<Answered>> {
    const deal: DealForAcknowledgement | null = await repo.findDealForAcknowledgement(dealId);
    const resource = deal && { creatorUserId: deal.creatorUserId, founderUserId: deal.founderUserId };
    // Not a party: the same answer as no such deal, so deal ids cannot be probed.
    if (!deal || !resource || !can({ id: userId }, "deal:read", resource)) return fail("not_found", "Deal not found.");
    // The founder is a party but not the one who answers.
    if (deal.creatorUserId !== userId) return fail("forbidden", "Only the creator answers a payment marked as sent.");

    const now = deps.now();
    const verdict = transitionDeal(deal.status, event, "creator", { withinAcknowledgementWindow: within(deal.paidMarkedAt, now) });
    if (!verdict.ok) {
      if (verdict.reason === "guard_failed") {
        return fail("state_conflict", "The 7 days to answer this payment have passed.", { allowed: [] });
      }
      return fail("state_conflict", `A deal that is ${deal.status} cannot be ${event === "acknowledge" ? "acknowledged" : "disputed"}.`, { allowed: [] });
    }

    // Acknowledging issues the receipt; disputing does not (PRD US-12: a disputed deal has none).
    let receipt = null;
    if (event === "acknowledge") {
      const basis = await repo.findReceiptBasis(deal.dealId);
      if (!basis) return fail("internal_error", "The statement for this deal could not be read.");
      receipt = { ...buildReceipt(basis, "acknowledged", now), settlementId: basis.settlementId };
    }

    const changed = await repo.resolve({
      dealId: deal.dealId,
      from: verdict.from,
      to: verdict.to,
      kind: event === "acknowledge" ? "creator_acknowledged" : "creator_disputed",
      reason: input.reason,
      note: input.note,
      actorUserId: userId,
      cutoff: windowCutoff(now),
      now,
      requestId,
      notifySupportEmail: event === "dispute" ? SUPPORT_EMAIL : null,
      receipt,
    });
    if (changed) return { ok: true, value: { deal_id: deal.dealId, status: verdict.to } };

    // Nothing changed: another answer or the tick got there first. Say what is true now.
    const current = await repo.findDealForAcknowledgement(dealId);
    return fail("state_conflict", `The deal changed while it was being answered. It is now ${current?.status ?? "unknown"}.`, { allowed: [] });
  }

  return {
    acknowledge: (userId: string, dealId: string, requestId: string) => answer(userId, dealId, requestId, "acknowledge", { reason: null, note: null }),
    dispute: (userId: string, dealId: string, input: DisputeInput, requestId: string) =>
      answer(userId, dealId, requestId, "dispute", { reason: input.reason, note: input.note }),
  };
}

// T11: paid_marked for 7 days becomes completed_unacknowledged. No receipt.
export function createAcknowledgementElapse(deps: { repo: AcknowledgementRepository }) {
  return async function elapse(now: Date, requestId: string, limit: number = TICK_BATCH_SIZE): Promise<string[]> {
    const verdict = transitionDeal("paid_marked", "acknowledgement_window_elapsed", "tick", { acknowledgementWindowElapsed: true });
    if (!verdict.ok) throw new Error("the deal machine has no acknowledgement_window_elapsed transition");
    return deps.repo.elapse({ from: verdict.from, to: verdict.to, cutoff: windowCutoff(now), limit, requestId });
  };
}

export type AcknowledgementService = ReturnType<typeof createAcknowledgementService>;
