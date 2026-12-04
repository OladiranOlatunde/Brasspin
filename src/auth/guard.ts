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
    return handler(request);
  };
}
