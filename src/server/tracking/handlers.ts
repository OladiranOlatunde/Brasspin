import { isReservedLinkCode } from "@/server/domain/tracking/link-code";
import { newRequestId } from "@/server/http/error-response";
import type { Hop, TryService } from "@/server/tracking/service";

// HTTP layer for GET /try/{code} and GET /try/{code}/go. No cookies are ever set: the link page
// makes no cookie and no third-party request (PRD 7.4.2, AGENTS.md 5). Nothing is cached, because
// every hit must reach the server to be counted and every redirect carries its own click token.

export type TryHandlerDeps = {
  service: TryService;
  log: (entry: Record<string, unknown>) => void;
};

export type TryResult = {
  response: Response;
  // The click write. Run it after the response has been sent (Next's after()); it never throws.
  afterResponse: (() => Promise<void>) | null;
};

const BASE_HEADERS = {
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow",
};

// Interim plain text. The friendly page is the Frontend's (PRD US-07); PRD wording is used for the
// revoked case ("This offer is no longer active"). Needs content review.
const text = (status: number, body: string, extra: Record<string, string> = {}) =>
  new Response(body, {
    status,
    headers: { ...BASE_HEADERS, "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff", ...extra },
  });

const text404 = (): TryResult => ({ response: text(404, "This link is not active."), afterResponse: null });

export function createTryHandlers(deps: TryHandlerDeps) {
  async function handle(request: Request, code: string, hop: Hop): Promise<TryResult> {
    const requestId = newRequestId();
    try {
      const outcome = await deps.service.resolve(code, hop, { method: request.method, headers: request.headers });
      switch (outcome.kind) {
        case "redirect": {
          const { record } = outcome;
          return {
            response: new Response(null, { status: 302, headers: { ...BASE_HEADERS, location: outcome.location } }),
            afterResponse: record
              ? async () => {
                  try {
                    await record();
                  } catch (error) {
                    // Class and code only: a database error message can carry the row's values.
                    const { name, code: errorCode } = (error ?? {}) as { name?: string; code?: string };
                    deps.log({ event: "try.click_not_recorded", request_id: requestId, name, code: errorCode });
                  }
                }
              : null,
          };
        }
        case "wrapper":
          // A wrapper link goes to its page, never to the destination and never as a direct
          // redirect, so a wrapper deal is never counted as a direct one (R20, ADR-021 amended).
          // No click is written: the click is the button on the page.
          return {
            response: new Response(null, { status: 302, headers: { ...BASE_HEADERS, location: outcome.location } }),
            afterResponse: null,
          };
        case "inactive":
          return { response: text(410, "This offer is no longer active."), afterResponse: null };
        case "unavailable":
          deps.log({ event: "try.invalid_destination", request_id: requestId });
          return { response: text(503, "This link is temporarily unavailable.", { "retry-after": "60" }), afterResponse: null };
        case "not_found":
          return { response: text(404, "This link is not active."), afterResponse: null };
      }
    } catch (error) {
      const { name, code: errorCode } = (error ?? {}) as { name?: string; code?: string };
      deps.log({ event: "try.lookup_failed", request_id: requestId, name, code: errorCode });
      return { response: text(503, "This link is temporarily unavailable.", { "retry-after": "5" }), afterResponse: null };
    }
  }

  // The product's own /try paths. `/try/healthcheck` is the uptime check (PRD 11): 200, no database,
  // no click. `/try/preview` is the sample link page, a page and not a redirect; if it reaches this
  // handler no such page exists, so it is a plain 404 and never looked up as a link.
  const reserved = (code: string): TryResult =>
    code.toLowerCase() === "healthcheck"
      ? { response: text(200, "ok"), afterResponse: null }
      : { response: text(404, "This link is not active."), afterResponse: null };

  return {
    // GET /try/{code}
    entry: (request: Request, code: string) =>
      isReservedLinkCode(code) ? Promise.resolve(reserved(code)) : handle(request, code, "entry"),
    // GET /try/{code}/go
    go: (request: Request, code: string) =>
      isReservedLinkCode(code) ? Promise.resolve(text404()) : handle(request, code, "go"),
  };
}

export type TryHandlers = ReturnType<typeof createTryHandlers>;
