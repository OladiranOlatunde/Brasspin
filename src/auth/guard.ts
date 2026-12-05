import { EnvError, readAuthEnv } from "@/config/env";
import { errorResponse } from "@/server/http/error-response";
import { checkSameOrigin, isMutation } from "@/server/http/same-origin";

export type RouteHandler<R extends Request = Request> = (request: R) => Promise<Response> | Response;

// Wraps the Auth.js route handler so it does nothing unless AUTH_ENABLED is "true".
// Disabled: 404 in the PRD error shape, with no database or provider touched.
// Enabled but misconfigured: 500, and only the variable names are logged, never values.
// Enabled: every mutating request passes the shared Origin and Sec-Fetch-Site check first
// (R25, ADR-026), before Auth.js reads a token or sends mail.
export function guardAuthRoute<R extends Request>(
  handler: RouteHandler<R>,
  read: typeof readAuthEnv = readAuthEnv,
): RouteHandler<R> {
  return async (request) => {
    try {
      const env = read();
      if (!env.enabled) {
        return errorResponse({ code: "not_found", message: "Sign-in is not available." });
      }
      if (isMutation(request.method)) {
        const origin = checkSameOrigin(request, env.appOrigin);
        if (!origin.ok) {
          return errorResponse({
            code: "forbidden",
            message: "This request must come from the app.",
          });
        }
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
