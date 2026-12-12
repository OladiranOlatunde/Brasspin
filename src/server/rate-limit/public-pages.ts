import { PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE, RATE_LIMIT_RETENTION_HOURS } from "@/config/constants";
import { clientIp } from "@/server/domain/tracking/client-ip";
import { counterKeyWeb } from "@/server/rate-limit/key-web";
import { consumeLimitCore } from "@/server/rate-limit/limiter-core";
import type { RateLimitStore } from "@/server/rate-limit/store";

// "Public pages 120/min/IP" (PRD 11.3), applied in the Node.js middleware (src/middleware.ts, ADR-041).
//
// Which routes. Only the pages an anonymous visitor reads, matched by exact path:
//   /                   the marketing home page
//   /offers             the offer list
//   /offers/{slug}      one offer page (one segment only: /offers/{slug}/apply is signed in)
// Left out on purpose: /api/** (has its own limits and checks), /try/** (the click path has its
// own per-link dedupe and must never be throttled by a page limit), /sign-in (Auth.js, its own
// limits), signed-in pages, static files, and /preview/**. Add a path here and to `config.matcher`
// in src/middleware.ts, which must be a literal.
//
// The middleware only counts. It adds no headers and never sets no-store, so it does not turn a
// static page into a dynamic one or change how a page is cached.
const PUBLIC_PAGE_PATTERNS: readonly RegExp[] = [/^\/$/, /^\/offers\/?$/, /^\/offers\/[^/]+\/?$/];

export const PUBLIC_PAGE_SCOPE = "public_page_ip";

export function isPublicPagePath(pathname: string): boolean {
  return PUBLIC_PAGE_PATTERNS.some((pattern) => pattern.test(pathname));
}

export type PublicPageDeps = {
  store: RateLimitStore;
  secret: string;
  now: () => Date;
  // Called with the error when counting fails. The request is let through (see below).
  onError: (error: unknown) => void;
};

type Visit = { method: string; pathname: string; headers: { get(name: string): string | null } };

// Returns a 429 response when this address has used its minute, otherwise null (let it through).
//
// Fails open. This limit protects capacity, not data: if the counter is down, a visitor who is
// not limited is a smaller harm than a public page that does not load. The authenticated and
// state-changing routes fail closed (they use their own limiters and checks).
//
// The address comes from clientIp(): x-vercel-forwarded-for first, which the platform sets and a
// visitor cannot choose. ASSUMPTION: the app runs behind Vercel (or another proxy that overwrites
// x-forwarded-for). On a host that passes the header through, a visitor could rotate it to avoid
// the limit; the limit would then be advisory. Nothing here trusts it for anything else.
// With no address at all the request is let through, not counted into one shared bucket.
export async function limitPublicPage(deps: PublicPageDeps, visit: Visit): Promise<Response | null> {
  if (visit.method !== "GET" && visit.method !== "HEAD") return null;
  if (!isPublicPagePath(visit.pathname)) return null;
  const ip = clientIp(visit.headers);
  if (ip === "") return null;

  try {
    const decision = await consumeLimitCore(
      {
        store: deps.store,
        secret: deps.secret,
        now: deps.now,
        retentionMs: RATE_LIMIT_RETENTION_HOURS * 3_600_000,
        onPurgeError: deps.onError,
        deriveKey: counterKeyWeb,
      },
      { scope: PUBLIC_PAGE_SCOPE, value: ip, limit: PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE, windowMs: 60_000 },
    );
    if (decision.allowed) return null;
    return new Response("Too many requests. Please wait a moment and try again.", {
      status: 429,
      headers: {
        "retry-after": String(decision.retryAfterSeconds),
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    deps.onError(error);
    return null;
  }
}
