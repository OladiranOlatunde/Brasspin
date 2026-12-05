import "server-only";
import { getSession } from "@/auth";
import { EnvError, readRuntimeEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { createDealHandlers, type DealHandlers } from "@/server/deals/handlers";
import { createDrizzleDealRepository } from "@/server/deals/repository.drizzle";
import { createDealService } from "@/server/deals/service";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";
import { randomSlugSuffix } from "@/server/offers/slug";

// Builds the handlers for one request from the real database, session and clock. Nothing
// runs at import time, so `next build` works with no environment.
export async function withDealHandlers(
  run: (handlers: DealHandlers) => Promise<Response>,
): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const handlers = createDealHandlers({
      service: createDealService({
        repo: createDrizzleDealRepository(getDatabase(env.databaseUrl)),
        now: () => new Date(),
        newId: () => crypto.randomUUID(),
        randomSuffix: () => randomSlugSuffix(),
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
