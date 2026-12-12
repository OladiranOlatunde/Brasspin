import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { json } from "@/server/http/json";
import type { StatementReadService } from "@/server/statement-read/service";

// GET /api/v1/deals/{dealId}/statement: the deal's two parties only. A GET changes nothing, so there
// is no origin check or Idempotency-Key. No rate limit, as the other authenticated GETs have none.
// Never cached: the statement is private to the two parties.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };

export type StatementReadHandlerDeps = {
  service: StatementReadService;
  getUserId: (request: Request) => Promise<string | null>;
};

export function createStatementReadHandlers(deps: StatementReadHandlerDeps) {
  return {
    async get(request: Request, dealId: string): Promise<Response> {
      const requestId = newRequestId();
      const userId = await deps.getUserId(request);
      if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId, headers: PRIVATE });
      if (!UUID.test(dealId)) return errorResponse({ code: "not_found", message: "Deal not found.", requestId, headers: PRIVATE });
      const result = await deps.service.getForParty(userId, dealId);
      if (!result.ok) return errorResponse({ code: result.code as ApiErrorCode, message: result.message, requestId, headers: PRIVATE });
      return json(200, result.value, PRIVATE);
    },
  };
}

export type StatementReadHandlers = ReturnType<typeof createStatementReadHandlers>;
