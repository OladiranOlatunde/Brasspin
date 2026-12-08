import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import type { PassService } from "@/server/passes/service";

// POST /api/v1/operator/passes: an operator gives a startup a pass for nothing (founder ruling, 7 Dec).
// A machine endpoint like the tick: a bearer secret, no session and no Origin check (OQ-60: only secret
// or signature endpoints are exempt, and this one is checked below). The pass is active at once, amount 0,
// with one audit row whose actor kind is operator and which keeps the reason. It is not idempotent on
// purpose: a second Campaign comp pass is a second pass. A Founding Annual one is refused while the
// startup already has one open.

export type OperatorPassHandlerDeps = {
  service: Pick<PassService, "grantComp">;
  operatorSecret: string;
};

const bodySchema = z.object({
  startup_id: z.uuid(),
  kind: z.enum(["campaign", "founding_annual"]),
  reason: z.string(),
});

function secretMatches(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function createOperatorPassHandler(deps: OperatorPassHandlerDeps) {
  return {
    async grant(request: Request): Promise<Response> {
      const requestId = newRequestId();
      const match = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "");
      // The same 401 for a missing and a wrong secret, so the two cannot be told apart.
      // An unset, empty or whitespace secret fails closed: nothing is accepted, whatever the caller sends.
      if (deps.operatorSecret.trim() === "" || !match || !secretMatches(match[1] ?? "", deps.operatorSecret)) {
        return errorResponse({ code: "unauthorized", message: "Unauthorized.", requestId });
      }
      let raw: unknown;
      try {
        raw = await request.json();
      } catch {
        return errorResponse({ code: "validation_error", message: "The body must be JSON.", requestId });
      }
      const parsed = bodySchema.safeParse(raw);
      if (!parsed.success) {
        const details = parsed.error.issues.map((issue) => ({ field: String(issue.path[0] ?? ""), rule: issue.code, message: issue.message }));
        return errorResponse({ code: "validation_error", message: "The request is not valid.", details, requestId });
      }
      const result = await deps.service.grantComp({
        startupId: parsed.data.startup_id,
        kind: parsed.data.kind,
        reason: parsed.data.reason,
        requestId,
      });
      if (!result.ok) {
        return errorResponse({ code: result.code, message: result.message, details: result.details, extra: result.extra, requestId });
      }
      return new Response(JSON.stringify({ pass: result.value }), {
        status: 201,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" },
      });
    },
  };
}

export type OperatorPassHandler = ReturnType<typeof createOperatorPassHandler>;
