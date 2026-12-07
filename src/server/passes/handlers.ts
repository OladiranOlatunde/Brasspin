import { PASS_CHECKOUTS_PER_FOUNDER_PER_DAY } from "@/config/constants";
import { PASS_KINDS, type PassKind } from "@/server/domain/enums";
import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { invalid, json, MAX_BODY_BYTES, readJson } from "@/server/http/json";
import { checkSameOrigin, hasJsonContentType } from "@/server/http/same-origin";
import type { IdempotencyRunner } from "@/server/idempotency/runner";
import { verifyWebhook } from "@/server/passes/signature";
import type { PassService, ServiceFailure } from "@/server/passes/service";
import type { LimitDecision } from "@/server/rate-limit/limiter";

// HTTP layer for passes (ADR-035): the founder's pass endpoints, the public seat count, and the
// payment webhook. Thin: it checks origin, session, idempotency, rate limit and signature, then calls
// the service. No provider name appears in any text a person can read.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };
// The seat counter holds no personal data and may be cached for a minute (ADR-035 section 2.6).
const PUBLIC_SEATS = { "cache-control": "public, max-age=0, s-maxage=60, stale-while-revalidate=60" };
const DAY_MS = 86_400_000;

export type PassHandlerDeps = {
  service: PassService;
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
  idempotency: IdempotencyRunner;
  limit: (request: { scope: string; value: string; limit: number; windowMs: number }) => Promise<LimitDecision>;
};

const failure = (result: ServiceFailure, requestId: string) =>
  errorResponse({ code: result.code as ApiErrorCode, message: result.message, details: result.details, extra: result.extra, requestId });

export function createPassHandlers(deps: PassHandlerDeps) {
  async function authenticate(request: Request, requestId: string): Promise<Response | { userId: string }> {
    const origin = checkSameOrigin(request, deps.appOrigin);
    if (!origin.ok) return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
    const userId = await deps.getUserId(request);
    if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
    return { userId };
  }

  return {
    // POST /api/v1/passes  { kind: "campaign" | "founding_annual" }
    async create(request: Request): Promise<Response> {
      const requestId = newRequestId();
      const who = await authenticate(request, requestId);
      if (who instanceof Response) return who;
      if (!hasJsonContentType(request)) {
        return invalid(requestId, [{ field: "content-type", rule: "content_type", message: "Send the request as application/json." }]);
      }
      return deps.idempotency({ userId: who.userId, request, requestId, required: true }, async () => {
        const body = await readJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        const value = body.value as { kind?: unknown } | null;
        const keys = typeof value === "object" && value !== null ? Object.keys(value) : [];
        if (keys.length !== 1 || !PASS_KINDS.includes(value?.kind as PassKind)) {
          return invalid(requestId, [{ field: "kind", rule: "one_of", message: "Choose a Campaign Pass or a Founding Annual Pass." }]);
        }
        const decision = await deps.limit({ scope: "pass_checkout", value: who.userId, limit: PASS_CHECKOUTS_PER_FOUNDER_PER_DAY, windowMs: DAY_MS });
        if (!decision.allowed) {
          return errorResponse({ code: "rate_limited", message: "Too many checkouts today. Try again tomorrow.", headers: { "retry-after": String(decision.retryAfterSeconds) }, requestId });
        }
        const result = await deps.service.startCheckout(who.userId, value?.kind as PassKind, requestId);
        return result.ok ? json(201, result.value, PRIVATE) : failure(result, requestId);
      });
    },

    // GET /api/v1/passes
    async list(request: Request): Promise<Response> {
      const requestId = newRequestId();
      const userId = await deps.getUserId(request);
      if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
      const result = await deps.service.listPasses(userId);
      return result.ok ? json(200, result.value, PRIVATE) : failure(result, requestId);
    },

    // GET /api/v1/passes/{id}: the checkout-return poll.
    async get(request: Request, passId: string): Promise<Response> {
      const requestId = newRequestId();
      const userId = await deps.getUserId(request);
      if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
      if (!UUID.test(passId)) return errorResponse({ code: "not_found", message: "Pass not found.", requestId });
      const result = await deps.service.getPass(userId, passId);
      return result.ok ? json(200, result.value, PRIVATE) : failure(result, requestId);
    },

    // GET /api/v1/passes/seats: public, no personal data.
    async seats(): Promise<Response> {
      return json(200, await deps.service.seats(), PUBLIC_SEATS);
    },
  };
}

export type PassHandlers = ReturnType<typeof createPassHandlers>;

export type WebhookHandlerDeps = {
  service: PassService;
  secret: string;
  now: () => Date;
};

// POST /api/webhooks/polar. No session and no Origin: the signature is the credential. Answers 401
// to anything that fails it, before reading any field of the body.
export function createWebhookHandler(deps: WebhookHandlerDeps) {
  return async function handle(request: Request): Promise<Response> {
    const requestId = newRequestId();
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > MAX_BODY_BYTES) return errorResponse({ code: "validation_error", message: "The request is too large.", requestId });
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_BYTES) return errorResponse({ code: "validation_error", message: "The request is too large.", requestId });

    const checked = verifyWebhook({ secret: deps.secret, headers: request.headers, rawBody, now: deps.now() });
    if (!checked.ok) return errorResponse({ code: "unauthorized", message: "The signature is not valid.", requestId });

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return errorResponse({ code: "validation_error", message: "The body is not valid JSON.", requestId });
    }
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      return errorResponse({ code: "validation_error", message: "The body must be a JSON object.", requestId });
    }
    const outcome = await deps.service.handleWebhook(checked.id, payload as Record<string, unknown>, requestId);
    // 202: the pass is not known yet (the event beat our own record). Left unprocessed on purpose.
    return json(outcome === "unmatched" ? 202 : 200, { received: true, outcome }, { "cache-control": "no-store" });
  };
}
