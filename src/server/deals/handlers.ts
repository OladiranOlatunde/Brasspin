import type { IdempotencyRunner } from "@/server/idempotency/runner";
import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { invalid, json, readOptionalJson } from "@/server/http/json";
import { checkSameOrigin } from "@/server/http/same-origin";
import type { DealService, DealServiceFailure } from "@/server/deals/service";

// HTTP layer for the deal endpoints. Thin: it checks the request, calls the service, and turns the
// result into a response. No business rule lives here.

export type DealHandlerDeps = {
  service: DealService;
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
  // Confirm creates the deliverables and links, so a repeated request with the same key must
  // return the first answer (OQ-56). Optional for the client, enforced when sent.
  idempotency: IdempotencyRunner;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A deal belongs to two people, so no shared cache may keep it.
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };

const failure = (result: DealServiceFailure, requestId: string) =>
  errorResponse({
    code: result.code as ApiErrorCode,
    message: result.message,
    details: result.details,
    extra: result.extra,
    requestId,
  });

export function createDealHandlers(deps: DealHandlerDeps) {
  return {
    // POST /api/v1/deals/{id}/confirm: the creator presses "Confirm these terms" (F-47).
    async confirm(request: Request, dealId: string): Promise<Response> {
      const requestId = newRequestId();
      const origin = checkSameOrigin(request, deps.appOrigin);
      if (!origin.ok) {
        return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
      }
      const userId = await deps.getUserId(request);
      if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
      if (!UUID.test(dealId)) return errorResponse({ code: "not_found", message: "Deal not found.", requestId });

      return deps.idempotency({ userId, request, requestId, required: false }, async () => {
        // The confirmation takes no body; anything sent is refused so nothing is silently ignored.
        const body = await readOptionalJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        if (typeof body.value !== "object" || body.value === null || Object.keys(body.value).length > 0) {
          return invalid(requestId, [{ field: "body", rule: "unknown_field", message: "This request takes no body." }]);
        }

        const result = await deps.service.confirmTerms(userId, dealId, requestId);
        if (!result.ok) return failure(result, requestId);
        const { created, deliverables, ...rest } = result.value;
        return json(
          created ? 201 : 200,
          {
            ...rest,
            deliverables: deliverables.map(({ code, ...row }) => ({ ...row, tracking_url: `${deps.appOrigin}/try/${code}` })),
          },
          PRIVATE,
        );
      });
    },
  };
}

export type DealHandlers = ReturnType<typeof createDealHandlers>;
