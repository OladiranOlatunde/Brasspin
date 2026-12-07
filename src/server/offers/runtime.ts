import "server-only";
import { getSession } from "@/auth";
import { EnvError, readRuntimeEnv } from "@/config/env";
import { isFeatureEnabled } from "@/config/feature-flags";
import { getDatabase } from "@/db/client";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";
import { createOfferHandlers, type OfferHandlers } from "@/server/offers/handlers";
import { createDrizzleOfferRepository } from "@/server/offers/repository.drizzle";
import { createOfferService } from "@/server/offers/service";
import { buildEntitlementService } from "@/server/passes/runtime";
import { randomSlugSuffix } from "@/server/offers/slug";

// Builds the handlers for one request from the real database, session and clock. Nothing
// runs at import time, so `next build` works with no environment.
export async function withOfferHandlers(run: (handlers: OfferHandlers) => Promise<Response>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const handlers = createOfferHandlers({
      service: createOfferService({
        repo: createDrizzleOfferRepository(getDatabase(env.databaseUrl)),
        now: () => new Date(),
        newId: () => crypto.randomUUID(),
        randomSuffix: () => randomSlugSuffix(),
        passes: buildEntitlementService(getDatabase(env.databaseUrl), env.appOrigin),
        boardEnabled: () => isFeatureEnabled("board"),
      }),
      getUserId: async () => {
        const session = await getSession();
        return session?.user?.id ?? null;
      },
      appOrigin: env.appOrigin,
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
