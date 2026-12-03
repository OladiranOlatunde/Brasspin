import { z } from "zod";
import { createRateLimiter } from "@/server/http/rate-limit";
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX } from "@/config/constants";
import { createOfferSchema, issuesToDetails, type ValidationDetail } from "@/server/domain/offer-input";
import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { checkSameOrigin, hasJsonContentType } from "@/server/http/same-origin";
import { decodeCursor } from "@/server/offers/cursor";
import type { OfferService, ServiceFailure } from "@/server/offers/service";

// HTTP layer for /api/v1/offers. Thin on purpose: it parses and checks the request, calls
// the service, and turns the result into a response. No business rule lives here.

export type OfferHandlerDeps = {
  service: OfferService;
  // The signed-in user's id, or null. Never throws for "not signed in".
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
};

const MAX_BODY_BYTES = 256 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/;

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });

const invalid = (requestId: string, details: ValidationDetail[]) =>
  errorResponse({
    code: "validation_error",
    message: details[0]?.message ?? "The request is not valid.",
    details,
    requestId,
  });

const failure = (result: ServiceFailure, requestId: string) =>
  errorResponse({
    code: result.code as ApiErrorCode,
    message: result.message,
    details: result.details,
    extra: result.extra,
    requestId,
  });

const listQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).default(PAGE_SIZE_DEFAULT),
  cursor: z.string().min(1).max(512).optional(),
  format: z.string().trim().min(1).max(40).optional(),
  region: z.string().trim().min(1).max(40).optional(),
  language: z.string().trim().min(1).max(40).optional(),
  platform: z.string().trim().min(1).max(40).optional(),
  beginner: z.enum(["true", "false"]).optional(),
});

async function readJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false; detail: ValidationDetail }> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  const tooLarge: ValidationDetail = { field: "body", rule: "too_large", message: "The request body is too large." };
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { ok: false, detail: tooLarge };
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return { ok: false, detail: tooLarge };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, detail: { field: "body", rule: "json", message: "The request body must be valid JSON." } };
  }
}

export function createOfferHandlers(deps: OfferHandlerDeps) {
  const limitCreate = createRateLimiter(30, 60_000);
  // Same-origin and JSON content type, for every state-changing request (PRD 10.6.1).
  function refuseUnsafeMutation(request: Request, requestId: string): Response | null {
    const origin = checkSameOrigin(request, deps.appOrigin);
    if (!origin.ok) {
      return errorResponse({
        code: "forbidden",
        message: "This request must come from the app.",
        requestId,
      });
    }
    return null;
  }

  const notSignedIn = (requestId: string) =>
    errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });

  return {
    // POST /api/v1/offers
    async create(request: Request): Promise<Response> {
      const requestId = newRequestId();
      const refused = refuseUnsafeMutation(request, requestId);
      if (refused) return refused;

      const userId = await deps.getUserId(request);
      if (userId === null) return notSignedIn(requestId);

      if (!limitCreate(userId)) return errorResponse({ code: "rate_limited", message: "Try again later.", requestId, headers: { "retry-after": "60" } });

      if (!hasJsonContentType(request)) {
        return invalid(requestId, [
          { field: "content-type", rule: "content_type", message: "Send the request as application/json." },
        ]);
      }
      const body = await readJson(request);
      if (!body.ok) return invalid(requestId, [body.detail]);

      const parsed = createOfferSchema.safeParse(body.value);
      if (!parsed.success) return invalid(requestId, issuesToDetails(parsed.error));

      const result = await deps.service.createOffer(userId, parsed.data, requestId);
      return result.ok ? json(201, result.value) : failure(result, requestId);
    },

    // GET /api/v1/offers
    async list(request: Request): Promise<Response> {
      const requestId = newRequestId();
      const query = listQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      if (!query.success) return invalid(requestId, issuesToDetails(query.error));

      const { limit, cursor: rawCursor, beginner, ...rest } = query.data;
      let cursor = null;
      if (rawCursor !== undefined) {
        cursor = decodeCursor(rawCursor);
        if (!cursor) {
          return invalid(requestId, [{ field: "cursor", rule: "invalid", message: "The cursor is not valid." }]);
        }
      }
      const result = await deps.service.listOffers(
        { ...rest, ...(beginner === undefined ? {} : { beginner: beginner === "true" }) },
        cursor,
        limit,
      );
      return result.ok ? json(200, result.value) : failure(result, requestId);
    },

    // GET /api/v1/offers/{slug}
    async read(request: Request, slug: string): Promise<Response> {
      const requestId = newRequestId();
      if (!SLUG.test(slug)) return errorResponse({ code: "not_found", message: "Offer not found.", requestId });

      const userId = await deps.getUserId(request);
      const result = await deps.service.readOffer(userId, slug);
      if (!result.ok) return failure(result, requestId);
      // The body depends on who asks (an owner sees more), so it must not be cached or shared.
      return json(200, result.value, { "cache-control": "private, no-store", vary: "Cookie" });
    },

    // POST /api/v1/offers/{id}/publish
    async publish(request: Request, id: string): Promise<Response> {
      const requestId = newRequestId();
      const refused = refuseUnsafeMutation(request, requestId);
      if (refused) return refused;

      const userId = await deps.getUserId(request);
      if (userId === null) return notSignedIn(requestId);
      if (!UUID.test(id)) return errorResponse({ code: "not_found", message: "Offer not found.", requestId });

      const result = await deps.service.publishOffer(userId, id, requestId);
      return result.ok ? json(200, result.value) : failure(result, requestId);
    },
  };
}

export type OfferHandlers = ReturnType<typeof createOfferHandlers>;
