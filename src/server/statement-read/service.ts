import { buildStatementView, type StatementView } from "@/server/domain/statement-view";
import type { ApiErrorCode } from "@/server/http/error-response";
import { can } from "@/server/policy/can";
import type { StatementReadRepository } from "@/server/statement-read/repository";

// A deal's statement history, for its two parties only (PRD 10.10: a deal is read by its parties).

export type ServiceFailure = { ok: false; code: ApiErrorCode; message: string };
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export function createStatementReadService(deps: { repo: StatementReadRepository }) {
  return {
    async getForParty(userId: string, dealId: string): Promise<ServiceResult<StatementView>> {
      const deal = await deps.repo.findDealForStatement(dealId);
      // A stranger and an unknown deal read the same, so deal ids cannot be probed.
      if (!deal || !can({ id: userId }, "deal:read", { creatorUserId: deal.creatorUserId, founderUserId: deal.founderUserId })) {
        return { ok: false, code: "not_found", message: "Deal not found." };
      }
      // No statement yet is not an error: the list is empty.
      const rows = await deps.repo.listStatements(deal.dealId);
      return { ok: true, value: buildStatementView(deal, rows) };
    },
  };
}

export type StatementReadService = ReturnType<typeof createStatementReadService>;
