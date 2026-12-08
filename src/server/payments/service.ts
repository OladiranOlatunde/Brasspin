import type { MarkPaidInput } from "@/server/domain/mark-paid-input";
import { transitionDeal } from "@/server/domain/states";
import type { ApiErrorCode } from "@/server/http/error-response";
import { can } from "@/server/policy/can";
import type { PaymentRepository } from "@/server/payments/repository";

// The founder says the statement was paid off-platform (PRD US-11, 10.5.3). The platform holds and
// moves no money: this records what the founder said. The amount is stored as given; a difference
// from the statement total is shown to the creator, never corrected or summed (ruling 2).

export type ServiceFailure = {
  ok: false;
  code: ApiErrorCode;
  message: string;
  details?: unknown;
  extra?: Record<string, unknown>;
};
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export type PaymentServiceDeps = {
  repo: PaymentRepository;
  now: () => Date;
};

export type MarkedPaid = {
  deal_id: string;
  status: string;
  confirmation_id: string;
  settlement_version: number;
  method: string;
  amount_cents: number;
  statement_total_cents: number;
  marked_at: string;
};

const fail = (code: ApiErrorCode, message: string, extra?: Record<string, unknown>): ServiceFailure => ({
  ok: false,
  code,
  message,
  extra,
});

export function createPaymentService(deps: PaymentServiceDeps) {
  const { repo } = deps;

  async function markPaid(
    userId: string,
    dealId: string,
    input: MarkPaidInput,
    requestId: string,
  ): Promise<ServiceResult<MarkedPaid>> {
    const deal = await repo.findDealForPayment(dealId);
    const resource = deal && { creatorUserId: deal.creatorUserId, founderUserId: deal.founderUserId };
    // Not a party: the same answer as no such deal, so deal ids cannot be probed.
    if (!deal || !resource || !can({ id: userId }, "deal:read", resource)) return fail("not_found", "Deal not found.");
    if (!can({ id: userId }, "deal:mark_paid", resource)) return fail("forbidden", "Only the founder marks a statement paid.");

    const verdict = transitionDeal(deal.status, "mark_paid", "founder");
    if (!verdict.ok || deal.settlementId === null) {
      return fail("state_conflict", `A deal that is ${deal.status} cannot be marked paid.`, { allowed: [] });
    }

    const result = await repo.markPaid({
      dealId: deal.dealId,
      from: verdict.from,
      to: verdict.to,
      actorUserId: userId,
      method: input.method,
      reference: input.reference,
      amountCents: input.amount_cents,
      now: deps.now(),
      requestId,
    });
    // The deal moved between the read and the write (a double submit or a race): nothing was written.
    if (!result) return fail("state_conflict", "This statement was already marked paid.", { allowed: [] });

    return {
      ok: true,
      value: {
        deal_id: deal.dealId,
        status: verdict.to,
        confirmation_id: result.confirmationId,
        settlement_version: result.settlementVersion,
        method: input.method,
        amount_cents: input.amount_cents,
        statement_total_cents: result.statementTotalCents,
        marked_at: result.markedAt.toISOString(),
      },
    };
  }

  return { markPaid };
}

export type PaymentService = ReturnType<typeof createPaymentService>;
