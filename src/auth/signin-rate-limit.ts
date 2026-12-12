import { isIP } from "node:net";
import {
  RATE_LIMIT_RETENTION_HOURS,
  RATE_LIMIT_SIGNIN_WINDOW_MS,
  SIGNIN_LIMIT_PER_EMAIL_PER_HOUR,
  SIGNIN_LIMIT_PER_IP_PER_HOUR,
} from "@/config/constants";
import { errorResponse } from "@/server/http/error-response";
import { consumeLimit, type LimiterDeps } from "@/server/rate-limit/limiter";
import type { RateLimitStore } from "@/server/rate-limit/store";

// Sign-in rate limit (PRD 11.3, ADR-016): 5 per hour per email and 20 per hour per IP, counted
// in Postgres before Auth.js sends the email. Returns a response to stop the request, or null
// to let it through.

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

// `/api/v1/auth/signin/<provider>`, the only Auth.js endpoint that sends mail.
const SIGNIN_POST = /\/auth\/signin\/[^/]+\/?$/;

// Longer than any legal address; a longer value is not an email and must not become a key.
const MAX_EMAIL_LENGTH = 320;

export type SignInLimitDeps = {
  store: RateLimitStore;
  secret: string;
  now?: () => Date;
  onPurgeError?: (error: unknown) => void;
};

// True only for the POST that asks Auth.js to send a magic link. Exported so the route can skip
// reading the rate-limit environment for sign-out, callbacks and the other Auth.js endpoints.
export function isSignInPost(request: Request): boolean {
  return request.method === "POST" && SIGNIN_POST.test(new URL(request.url).pathname);
}

export async function enforceSignInLimit(
  request: Request,
  deps: SignInLimitDeps,
): Promise<Response | null> {
  if (!isSignInPost(request)) return null;

  const limiter: LimiterDeps = {
    store: deps.store,
    secret: deps.secret,
    now: deps.now ?? (() => new Date()),
    retentionMs: RATE_LIMIT_RETENTION_HOURS * HOUR_MS,
    onPurgeError:
      deps.onPurgeError ??
      ((error) => {
        const { name, code } = (error ?? {}) as { name?: string; code?: string };
        console.error(JSON.stringify({ event: "rate_limit.purge_failed", name, code }));
      }),
  };

  // IP first: a request refused by IP must not also spend the target email's allowance.
  const ip = clientIp(request);
  if (ip !== null) {
    const decision = await consumeLimit(limiter, {
      scope: "signin_ip",
      value: ip,
      limit: SIGNIN_LIMIT_PER_IP_PER_HOUR,
      windowMs: RATE_LIMIT_SIGNIN_WINDOW_MS,
    });
    if (!decision.allowed) return tooMany(decision.retryAfterSeconds);
  }

  const email = await formEmail(request);
  if (email !== null) {
    const decision = await consumeLimit(limiter, {
      scope: "signin_email",
      value: email,
      limit: SIGNIN_LIMIT_PER_EMAIL_PER_HOUR,
      windowMs: RATE_LIMIT_SIGNIN_WINDOW_MS,
    });
    if (!decision.allowed) return tooMany(decision.retryAfterSeconds);
  }

  return null;
}

function tooMany(retryAfterSeconds: number): Response {
  return errorResponse({
    code: "rate_limited",
    message: "Too many sign-in attempts. Try again later.",
    headers: { "retry-after": String(retryAfterSeconds) },
  });
}

// Reads the email from a clone, so the route handler still gets the body. Only the two form
// content types carry one; anything else is left to Auth.js to reject.
async function formEmail(request: Request): Promise<string | null> {
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/(?:x-www-form-urlencoded|multipart\/form-data)\b/i.test(type)) return null;
  try {
    const form = await request.clone().formData();
    const value = form.get("email");
    if (typeof value !== "string") return null;
    const email = value.trim().toLowerCase();
    if (email === "" || email.length > MAX_EMAIL_LENGTH) return null;
    return email;
  } catch {
    // A malformed body cannot be a sign-in attempt; Auth.js answers it with its own error.
    return null;
  }
}

// The client address as the platform reports it. Vercel sets `x-forwarded-for` and overwrites
// any value the client sent. A request that reaches the origin directly could forge the header;
// see the PR for that limitation. An address that is not an IP is ignored rather than keyed.
export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  const candidate = (forwarded?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "").trim();
  if (candidate === "" || candidate.length > 45) return null;
  return isIP(candidate) === 0 ? null : candidate;
}
