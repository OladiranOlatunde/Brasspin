import { createRateLimiter } from "@/server/http/rate-limit";
import { EnvError, readAuthEnv } from "@/config/env";
import { errorResponse } from "@/server/http/error-response";

export type RouteHandler<R extends Request = Request> = (request: R) => Promise<Response> | Response;

// Wraps the Auth.js route handler so it does nothing unless AUTH_ENABLED is "true".
// Disabled: 404 in the PRD error shape, with no database or provider touched.
// Enabled but misconfigured: 500, and only the variable names are logged, never values.
export function guardAuthRoute<R extends Request>(
  handler: RouteHandler<R>,
  read: typeof readAuthEnv = readAuthEnv,
): RouteHandler<R> {
  const limitEmail = createRateLimiter(5, 900_000);
  const limitIp = createRateLimiter(30, 900_000);
  return async (request) => {
    try {
      if (!read().enabled) {
        return errorResponse({ code: "not_found", message: "Sign-in is not available." });
      }
    } catch (error) {
      if (error instanceof EnvError) {
        console.error(JSON.stringify({ event: "auth.misconfigured", variables: error.variables }));
        return errorResponse({ code: "internal_error", message: "Sign-in is not configured correctly." });
      }
      throw error;
    }
    if (request.method === "POST" && /\/signin(?:\/resend)?\/?$/.test(new URL(request.url).pathname)) {
      // Only trust the platform-provided address on Vercel; otherwise use a shared fallback.
      const ip = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for") ?? "unknown" : "unknown";
      const refused = () => errorResponse({ code: "rate_limited", message: "Try again later.", headers: { "retry-after": "900" } });
      if (!limitIp(ip)) return refused();
      try {
        const form = await request.clone().formData();
        const email = form.get("email");
        if (typeof email === "string" && !limitEmail(email.trim().toLowerCase())) return refused();
      } catch {
        return errorResponse({ code: "validation_error", message: "Invalid sign-in request." });
      }
    }
    return handler(request);
  };
}
