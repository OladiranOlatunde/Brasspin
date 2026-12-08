import { DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR } from "@/config/constants";
import { disputeInputSchema, emptyAcknowledgeInputSchema } from "@/server/domain/dispute-input";
import { issuesToDetails } from "@/server/domain/offer-input";
import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { invalid, json, readJson, readOptionalJson } from "@/server/http/json";
import { checkSameOrigin, hasJsonContentType } from "@/server/http/same-origin";
import type { IdempotencyRunner } from "@/server/idempotency/runner";
import type { LimitDecision } from "@/server/rate-limit/limiter";
import type { AcknowledgementService, ServiceFailure } from "@/server/acknowledgement/service";

// HTTP layer for POST /deals/{id}/acknowledge and /dispute. Thin: origin, session, idempotency
// (required, R15), rate limit, body check, then the service.

const HOUR_MS = 3_600_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };

export type AcknowledgementHandlerDeps = {
  service: AcknowledgementService;
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
  idempotency: IdempotencyRunner;
  limit: (request: { scope: string; value: string; limit: number; windowMs: number }) => Promise<LimitDecision>;
};

const failure = (result: ServiceFailure, requestId: string) =>
  errorResponse({ code: result.code as ApiErrorCode, message: result.message, details: result.details, extra: result.extra, requestId });

export function createAcknowledgementHandlers(deps: AcknowledgementHandlerDeps) {
  async function run(
    request: Request,
    dealId: string,
    scope: "deal_acknowledge" | "deal_dispute",
    work: (userId: string, requestId: string) => Promise<Response>,
  ): Promise<Response> {
    const requestId = newRequestId();
    const origin = checkSameOrigin(request, deps.appOrigin);
    if (!origin.ok) return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
    const userId = await deps.getUserId(request);
    if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
    if (!UUID.test(dealId)) return errorResponse({ code: "not_found", message: "Deal not found.", requestId });

    return deps.idempotency({ userId, request, requestId, required: true }, async () => {
      const decision = await deps.limit({
        scope,
        value: userId,
        limit: DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR,
        windowMs: HOUR_MS,
      });
      if (!decision.allowed) {
        return errorResponse({
          code: "rate_limited",
          message: "Too many requests. Try again later.",
          headers: { "retry-after": String(decision.retryAfterSeconds) },
          requestId,
        });
      }
      return work(userId, requestId);
    });
  }

  return {
    // POST /api/v1/deals/{id}/acknowledge: the creator confirms the payment arrived.
    acknowledge(request: Request, dealId: string): Promise<Response> {
      return run(request, dealId, "deal_acknowledge", async (userId, requestId) => {
        const body = await readOptionalJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        if (!emptyAcknowledgeInputSchema.safeParse(body.value).success) {
          return invalid(requestId, [{ field: "body", rule: "unknown_field", message: "This request takes no body." }]);
        }
        const result = await deps.service.acknowledge(userId, dealId, requestId);
        return result.ok ? json(200, result.value, PRIVATE) : failure(result, requestId);
      });
    },

    // POST /api/v1/deals/{id}/dispute: the creator reports the payment did not arrive as stated.
    dispute(request: Request, dealId: string): Promise<Response> {
      return run(request, dealId, "deal_dispute", async (userId, requestId) => {
        if (!hasJsonContentType(request)) {
          return invalid(requestId, [{ field: "content-type", rule: "content_type", message: "Send the request as application/json." }]);
        }
        const body = await readJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        const parsed = disputeInputSchema.safeParse(body.value);
        if (!parsed.success) return invalid(requestId, issuesToDetails(parsed.error));
        const result = await deps.service.dispute(userId, dealId, parsed.data, requestId);
        return result.ok ? json(200, result.value, PRIVATE) : failure(result, requestId);
      });
    },
  };
}

export type AcknowledgementHandlers = ReturnType<typeof createAcknowledgementHandlers>;
