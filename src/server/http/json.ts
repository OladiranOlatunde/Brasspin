import type { ValidationDetail } from "@/server/domain/offer-input";
import { errorResponse } from "@/server/http/error-response";

// Request and response helpers shared by every /api/v1 handler module.

export const MAX_BODY_BYTES = 256 * 1024;

export const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });

export const invalid = (requestId: string, details: ValidationDetail[]) =>
  errorResponse({
    code: "validation_error",
    message: details[0]?.message ?? "The request is not valid.",
    details,
    requestId,
  });

type Body = { ok: true; value: unknown } | { ok: false; detail: ValidationDetail };

const TOO_LARGE: ValidationDetail = { field: "body", rule: "too_large", message: "The request body is too large." };

const declaredLength = (request: Request) => Number(request.headers.get("content-length") ?? "0");

function parse(text: string): Body {
  if (text.length > MAX_BODY_BYTES) return { ok: false, detail: TOO_LARGE };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, detail: { field: "body", rule: "json", message: "The request body must be valid JSON." } };
  }
}

export async function readJson(request: Request): Promise<Body> {
  const declared = declaredLength(request);
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { ok: false, detail: TOO_LARGE };
  return parse(await request.text());
}

// For an endpoint whose body is optional: no body at all is the empty object. A body that is
// sent must still be JSON, sent as JSON, and within the size limit.
export async function readOptionalJson(request: Request): Promise<Body> {
  const declared = declaredLength(request);
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { ok: false, detail: TOO_LARGE };
  // A missing content-length does not mean an empty body (a chunked request has none), so only
  // an explicit zero, or no body stream at all, is treated as empty without reading.
  if (request.body === null || request.headers.get("content-length") === "0") return { ok: true, value: {} };
  const text = await request.text();
  if (text.trim() === "") return { ok: true, value: {} };
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return {
      ok: false,
      detail: { field: "content-type", rule: "content_type", message: "Send the request as application/json." },
    };
  }
  return parse(text);
}
