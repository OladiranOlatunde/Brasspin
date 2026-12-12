import { acceptInputSchema, applyInputSchema } from "@/server/domain/application-input";
import { issuesToDetails } from "@/server/domain/offer-input";
import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { invalid, json, readJson, readOptionalJson } from "@/server/http/json";
import { checkSameOrigin, hasJsonContentType } from "@/server/http/same-origin";
import type { ApplyLimit } from "@/server/applications/apply-limit";

import type { IdempotencyRunner } from "@/server/idempotency/runner";
import type { ApplicationService, ServiceFailure } from "@/server/applications/service";

// HTTP layer for the application endpoints (PRD 10.6.2). Thin on purpose: it parses and checks
// the request, calls the service, and turns the result into a response. No business rule lives here.

export type ApplicationHandlerDeps = {
  service: ApplicationService;
  // The signed-in user's id, or null. Never throws for "not signed in".
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
  // 20 applications per user per day (PRD 11.3). Required, so a caller cannot forget it.
  applyLimit: ApplyLimit;

  // Idempotency-Key (OQ-56). Required on accept: it freezes terms and creates the deal.
  idempotency: IdempotencyRunner;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// An application belongs to two people and says what each said, so no shared cache may keep it.
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };

const failure = (result: ServiceFailure, requestId: string) =>
  errorResponse({
    code: result.code as ApiErrorCode,
    message: result.message,
    details: result.details,
    extra: result.extra,
    requestId,
  });

export function createApplicationHandlers(deps: ApplicationHandlerDeps) {
  // Same-origin, then the session: the order every state-changing endpoint uses (PRD 10.6.1).
  async function authenticate(request: Request, requestId: string): Promise<Response | { userId: string }> {
    const origin = checkSameOrigin(request, deps.appOrigin);
    if (!origin.ok) {
      return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
    }
    const userId = await deps.getUserId(request);
    if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
    return { userId };
  }

  return {
    // POST /api/v1/offers/{id}/applications
    async apply(request: Request, offerId: string): Promise<Response> {
      const requestId = newRequestId();
      const who = await authenticate(request, requestId);
      if (who instanceof Response) return who;
      if (!UUID.test(offerId)) return errorResponse({ code: "not_found", message: "Offer not found.", requestId });

      if (!hasJsonContentType(request)) {
        return invalid(requestId, [
          { field: "content-type", rule: "content_type", message: "Send the request as application/json." },
        ]);
      }
      const body = await readJson(request);
      if (!body.ok) return invalid(requestId, [body.detail]);
      const parsed = applyInputSchema.safeParse(body.value);
      if (!parsed.success) return invalid(requestId, issuesToDetails(parsed.error));

      // After validation, so a malformed request does not spend the allowance; before the service,
      // so a refused request writes nothing.
      const decision = await deps.applyLimit(who.userId);
      if (!decision.allowed) {
        return errorResponse({
          code: "rate_limited",
          message: "You have reached today's limit of applications. Try again tomorrow.",
          headers: { "retry-after": String(decision.retryAfterSeconds) },
          requestId,
        });
      }

      const result = await deps.service.applyToOffer(who.userId, offerId, parsed.data, requestId);
      if (!result.ok) return failure(result, requestId);
      // 201 for a new application, 200 with the existing one for a repeat (PRD 10.6.3).
      return json(result.value.created ? 201 : 200, result.value.view, PRIVATE);
    },

    // POST /api/v1/applications/{id}/accept
    async accept(request: Request, applicationId: string): Promise<Response> {
      const requestId = newRequestId();
      const who = await authenticate(request, requestId);
      if (who instanceof Response) return who;
      if (!UUID.test(applicationId)) return errorResponse({ code: "not_found", message: "Application not found.", requestId });

      return deps.idempotency({ userId: who.userId, request, requestId, required: true }, async () => {
        const body = await readOptionalJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        const parsed = acceptInputSchema.safeParse(body.value);
        if (!parsed.success) return invalid(requestId, issuesToDetails(parsed.error));

        const result = await deps.service.acceptApplication(who.userId, applicationId, parsed.data, requestId);
        if (!result.ok) return failure(result, requestId);
        const { created, ...accepted } = result.value;
        // 201 when this call made the deal; 200 with the same deal when it already existed.
        return json(created ? 201 : 200, accepted, PRIVATE);
      });
    },

    // POST /api/v1/applications/{id}/decline
    async decline(request: Request, applicationId: string): Promise<Response> {
      const requestId = newRequestId();
      const who = await authenticate(request, requestId);
      if (who instanceof Response) return who;
      if (!UUID.test(applicationId)) return errorResponse({ code: "not_found", message: "Application not found.", requestId });

      // Honoured when sent (OQ-56 route audit): a retry of a lost answer gets the first answer back.
      return deps.idempotency({ userId: who.userId, request, requestId, required: false }, async () => {
        // Decline takes no body; anything sent is refused so nothing is silently ignored.
        const body = await readOptionalJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        if (typeof body.value !== "object" || body.value === null || Object.keys(body.value).length > 0) {
          return invalid(requestId, [{ field: "body", rule: "unknown_field", message: "This request takes no body." }]);
        }

        const result = await deps.service.declineApplication(who.userId, applicationId, requestId);
        return result.ok ? json(200, result.value, PRIVATE) : failure(result, requestId);
      });
    },
  };
}

export type ApplicationHandlers = ReturnType<typeof createApplicationHandlers>;
