import { MARK_PAID_PER_FOUNDER_PER_HOUR } from "@/config/constants";
import { markPaidSchema } from "@/server/domain/mark-paid-input";
import { issuesToDetails } from "@/server/domain/offer-input";
import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { invalid, json, readJson } from "@/server/http/json";
import { checkSameOrigin, hasJsonContentType } from "@/server/http/same-origin";
import type { IdempotencyRunner } from "@/server/idempotency/runner";
import type { PaymentService, ServiceFailure } from "@/server/payments/service";
import type { LimitDecision } from "@/server/rate-limit/limiter";

// HTTP layer for marking a statement paid. Thin: origin, session, idempotency, rate limit, parse,
// service, response. No business rule lives here.

const HOUR_MS = 3_600_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };

export type PaymentHandlerDeps = {
  service: PaymentService;
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
  idempotency: IdempotencyRunner;
  limit: (request: { scope: string; value: string; limit: number; windowMs: number }) => Promise<LimitDecision>;
};

const failure = (result: ServiceFailure, requestId: string) =>
  errorResponse({ code: result.code as ApiErrorCode, message: result.message, details: result.details, extra: result.extra, requestId });

export function createPaymentHandlers(deps: PaymentHandlerDeps) {
  return {
    // POST /api/v1/deals/{id}/statement/mark-paid (the founder; Idempotency-Key required, R15).
    async markPaid(request: Request, dealId: string): Promise<Response> {
      const requestId = newRequestId();
      const origin = checkSameOrigin(request, deps.appOrigin);
      if (!origin.ok) return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
      const userId = await deps.getUserId(request);
      if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
      if (!UUID.test(dealId)) return errorResponse({ code: "not_found", message: "Deal not found.", requestId });
      if (!hasJsonContentType(request)) {
        return invalid(requestId, [{ field: "content-type", rule: "content_type", message: "Send the request as application/json." }]);
      }

      return deps.idempotency({ userId, request, requestId, required: true }, async () => {
        const body = await readJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        const parsed = markPaidSchema.safeParse(body.value);
        if (!parsed.success) return invalid(requestId, issuesToDetails(parsed.error));

        const decision = await deps.limit({
          scope: "mark_paid_founder",
          value: userId,
          limit: MARK_PAID_PER_FOUNDER_PER_HOUR,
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

        const result = await deps.service.markPaid(userId, dealId, parsed.data, requestId);
        return result.ok ? json(201, result.value, PRIVATE) : failure(result, requestId);
      });
    },
  };
}

export type PaymentHandlers = ReturnType<typeof createPaymentHandlers>;
