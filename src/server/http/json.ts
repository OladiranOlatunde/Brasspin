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

export async function readJson(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false; detail: ValidationDetail }> {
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
