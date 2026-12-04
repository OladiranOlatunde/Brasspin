import { issuesToDetails } from "@/server/domain/offer-input";
import { putStartupSchema } from "@/server/domain/startup-input";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { invalid, json, readJson } from "@/server/http/json";
import { checkSameOrigin, hasJsonContentType } from "@/server/http/same-origin";
import type { StartupService } from "@/server/startups/service";

// HTTP layer for /api/v1/startups/me. Thin on purpose: it parses and checks the request,
// calls the service, and turns the result into a response. No business rule lives here.

export type StartupHandlerDeps = {
  service: StartupService;
  // The signed-in user's id, or null. Never throws for "not signed in".
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
};

// The body is about one person's own profile, so no shared cache may keep it.
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };

export function createStartupHandlers(deps: StartupHandlerDeps) {
  return {
    // PUT /api/v1/startups/me
    async put(request: Request): Promise<Response> {
      const requestId = newRequestId();

      const origin = checkSameOrigin(request, deps.appOrigin);
      if (!origin.ok) {
        return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
      }

      const userId = await deps.getUserId(request);
      if (userId === null) {
        return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
      }

      if (!hasJsonContentType(request)) {
        return invalid(requestId, [
          { field: "content-type", rule: "content_type", message: "Send the request as application/json." },
        ]);
      }
      const body = await readJson(request);
      if (!body.ok) return invalid(requestId, [body.detail]);

      const parsed = putStartupSchema.safeParse(body.value);
      if (!parsed.success) return invalid(requestId, issuesToDetails(parsed.error));

      const result = await deps.service.putStartup(userId, parsed.data, requestId);
      if (!result.ok) {
        return errorResponse({
          code: result.code,
          message: result.message,
          details: result.details,
          extra: result.extra,
          requestId,
        });
      }
      return json(result.value.created ? 201 : 200, result.value.startup, PRIVATE);
    },
  };
}

export type StartupHandlers = ReturnType<typeof createStartupHandlers>;
