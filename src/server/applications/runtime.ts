import "server-only";
import { getSession } from "@/auth";
import { EnvError, readRateLimitEnv, readRuntimeEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { createApplyLimit } from "@/server/applications/apply-limit";
import { createApplicationHandlers, type ApplicationHandlers } from "@/server/applications/handlers";
import { createDrizzleApplicationRepository } from "@/server/applications/repository.drizzle";
import { createApplicationService } from "@/server/applications/service";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";
import { buildEntitlementService } from "@/server/passes/runtime";
import { randomSlugSuffix } from "@/server/offers/slug";
import { createRateLimitStore } from "@/server/rate-limit/repository.drizzle";

// Builds the handlers for one request from the real database, session and clock. Nothing
// runs at import time, so `next build` works with no environment.
export async function withApplicationHandlers(
  run: (handlers: ApplicationHandlers) => Promise<Response>,
): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const rateLimit = readRateLimitEnv();
    const handlers = createApplicationHandlers({
      service: createApplicationService({
        repo: createDrizzleApplicationRepository(getDatabase(env.databaseUrl)),
        now: () => new Date(),
        newId: () => crypto.randomUUID(),
        randomSuffix: () => randomSlugSuffix(),
        passes: buildEntitlementService(getDatabase(env.databaseUrl), env.appOrigin),
      }),
      getUserId: async () => {
        const session = await getSession();
        return session?.user?.id ?? null;
      },
      appOrigin: env.appOrigin,
      applyLimit: createApplyLimit({
        store: createRateLimitStore(getDatabase(rateLimit.databaseUrl)),
        secret: rateLimit.secret,
      }),
      idempotency: createIdempotencyRunner({
        store: createIdempotencyStore(getDatabase(env.databaseUrl)),
        now: () => new Date(),
        onHousekeepingError: (error) => {
          const { name, code } = (error ?? {}) as { name?: string; code?: string };
          console.error(JSON.stringify({ event: "idempotency.housekeeping_failed", name, code }));
        },
      }),
    });
    return await run(handlers);
  } catch (error) {
    if (error instanceof EnvError) {
      console.error(JSON.stringify({ event: "api.misconfigured", request_id: requestId, variables: error.variables }));
      return errorResponse({ code: "internal_error", message: "The server is not configured correctly.", requestId });
    }
    // Log the class and code only. A database error message can contain the values of the row.
    const { name, code } = (error ?? {}) as { name?: string; code?: string };
    console.error(JSON.stringify({ event: "api.unhandled_error", request_id: requestId, name, code }));
    return errorResponse({ code: "internal_error", message: "Something went wrong.", requestId });
  }
}
