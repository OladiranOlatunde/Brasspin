import { INGEST_MAX_BODY_BYTES, INGEST_SIGNATURE_HEADER } from "@/config/constants";
import { newRequestId } from "@/server/http/error-response";
import { readCappedBody } from "@/server/ingest/body";
import { sitePeekSchema } from "@/server/ingest/payload";
import type { IngestService } from "@/server/ingest/service";

// POST /api/track/event (PRD 10.6.3). Machine endpoint: the credential is the HMAC signature or the registered
// browser Origin, never a cookie. Order of work: content type, then the body is read under the byte cap (so an
// oversize body is refused before any HMAC work), then the site is found, then the sender is authenticated.
//
// Never logs a body, a signature, a secret or an Origin: a log line carries the request id and an outcome only.
// Sends no cookie, ever (L-04).

type Log = (entry: Record<string, unknown>) => void;
export type IngestHandlerDeps = { service: IngestService; log: Log; maxBodyBytes?: number };

const BASE_HEADERS = { "cache-control": "no-store", "x-content-type-options": "nosniff" } as const;
const JSON_TYPE = "application/json; charset=utf-8";
// text/plain is what a cross-origin sendBeacon can send without a CORS preflight; the body is still JSON.
const ACCEPTED_TYPES = new Set(["application/json", "text/plain"]);

function reply(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, "content-type": JSON_TYPE, ...extra } });
}

function failure(status: number, code: string, message: string, requestId: string, extra: Record<string, string> = {}, details?: unknown): Response {
  return reply(status, { error: { code, message, ...(details === undefined ? {} : { details }), request_id: requestId } }, extra);
}

const mediaType = (request: Request) => request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";

// The CORS answer to a browser's preflight. It reveals nothing: the real check happens on the POST, where the
// site is known. The Origin is echoed, never "*".
export function handlePreflight(request: Request): Response {
  const origin = request.headers.get("origin");
  return new Response(null, {
    status: 204,
    headers: {
      ...BASE_HEADERS,
      ...(origin ? { "access-control-allow-origin": origin, vary: "Origin" } : {}),
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "600",
    },
  });
}

export function createIngestHandler(deps: IngestHandlerDeps) {
  const maxBytes = deps.maxBodyBytes ?? INGEST_MAX_BODY_BYTES;

  return async function handle(request: Request): Promise<Response> {
    const requestId = newRequestId();
    const finish = (response: Response, outcome: string) => {
      deps.log({ event: "ingest.response", request_id: requestId, status: response.status, outcome });
      return response;
    };

    if (!ACCEPTED_TYPES.has(mediaType(request))) {
      return finish(failure(415, "unsupported_media_type", "Send the event as JSON.", requestId), "content_type");
    }

    const read = await readCappedBody(request, maxBytes);
    if (!read.ok) {
      return read.reason === "too_large"
        ? finish(failure(413, "payload_too_large", "The event is too large.", requestId), "too_large")
        : finish(failure(400, "bad_request", "The body could not be read.", requestId), "unreadable");
    }

    let body: unknown;
    try {
      body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(read.bytes));
    } catch {
      return finish(failure(422, "validation_error", "The body must be valid JSON.", requestId, {}, [{ field: "body", rule: "json" }]), "malformed_json");
    }
    const peek = sitePeekSchema.safeParse(body);
    if (!peek.success) {
      return finish(failure(422, "validation_error", "The event is not valid.", requestId, {}, [{ field: "site", rule: "required" }]), "no_site");
    }

    try {
      const result = await deps.service.ingest({
        rawBody: read.bytes,
        body,
        site: peek.data.site,
        signatureHeader: request.headers.get(INGEST_SIGNATURE_HEADER),
        origin: request.headers.get("origin"),
      });
      if (result.kind === "accepted") {
        return finish(
          reply(202, { status: result.status }, result.allowOrigin ? { "access-control-allow-origin": result.allowOrigin, vary: "Origin" } : {}),
          result.status,
        );
      }
      const extra: Record<string, string> = result.retryAfterSeconds === undefined ? {} : { "retry-after": String(result.retryAfterSeconds) };
      return finish(failure(result.status, result.code, result.message, requestId, extra, result.details), result.code);
    } catch (error) {
      // Name and code only: a database error message can carry values.
      const { name, code } = (error ?? {}) as { name?: string; code?: string };
      deps.log({ event: "ingest.unhandled_error", request_id: requestId, name, code });
      return failure(500, "internal_error", "Something went wrong.", requestId);
    }
  };
}
