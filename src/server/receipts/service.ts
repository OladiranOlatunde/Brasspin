import { partyReceiptView, type PartyReceiptView } from "@/server/domain/receipt";
import type { ApiErrorCode } from "@/server/http/error-response";
import { can } from "@/server/policy/can";
import type { ReceiptRepository } from "@/server/receipts/repository";

// Reading a deal's receipt (PRD 10.10: a private receipt is read by its two parties, nobody else).

export type ServiceFailure = { ok: false; code: ApiErrorCode; message: string };
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export function createReceiptService(deps: { repo: ReceiptRepository }) {
  return {
    async getForParty(userId: string, dealId: string): Promise<ServiceResult<PartyReceiptView>> {
      const found = await deps.repo.findForDeal(dealId);
      // A stranger, an unknown deal and a deal with no receipt all read the same, so nothing can be probed.
      if (!found || !can({ id: userId }, "deal:read", { creatorUserId: found.creatorUserId, founderUserId: found.founderUserId })) {
        return { ok: false, code: "not_found", message: "Receipt not found." };
      }
      if (found.receipt === null) return { ok: false, code: "not_found", message: "Receipt not found." };
      return { ok: true, value: partyReceiptView(found.receipt, found.parties) };
    },
  };
}

export type ReceiptService = ReturnType<typeof createReceiptService>;
