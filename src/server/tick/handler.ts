import { createHash, timingSafeEqual } from "node:crypto";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import type { TickService } from "@/server/tick/service";

// POST /api/cron/tick (PRD 10.11). Authenticated by a bearer secret, not by a session or an
// Origin header: it is a machine endpoint, so the same-origin check does not apply to it (OQ-60,
// approved as recommended: only endpoints authenticated by a secret or signature are exempt, and
// this one is checked below). Any scheduler that can send a POST with a header can drive it; it
// does not assume Vercel cron.

export type TickHandlerDeps = {
  service: TickService;
  cronSecret: string;
};

// Compares digests, so the length of the secret is not leaked and the comparison is constant time.
function secretMatches(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function createTickHandler(deps: TickHandlerDeps) {
  return {
    async tick(request: Request): Promise<Response> {
      const requestId = newRequestId();
      const header = request.headers.get("authorization") ?? "";
      const match = /^Bearer (.+)$/.exec(header);
      // 401 for a missing or wrong secret, with the same body, so the two cannot be told apart.
      if (!match || !secretMatches(match[1] ?? "", deps.cronSecret)) {
        return errorResponse({ code: "unauthorized", message: "Unauthorized.", requestId });
      }
      const report = await deps.service.run();
      return new Response(JSON.stringify(report), {
        // 200 even when a step failed: the body says which, and a scheduler that retries on 5xx
        // would otherwise re-run the steps that did succeed (safe, but noisy).
        status: 200,
        headers: { "content-type": "application/json", "cache-control": "private, no-store" },
      });
    },
  };
}

export type TickHandler = ReturnType<typeof createTickHandler>;
