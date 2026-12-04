import "server-only";
import { getSession } from "@/auth";
import { EnvError, readRuntimeEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { randomSlugSuffix } from "@/server/offers/slug";
import { createStartupHandlers, type StartupHandlers } from "@/server/startups/handlers";
import { createDrizzleStartupRepository } from "@/server/startups/repository.drizzle";
import { createStartupService } from "@/server/startups/service";

// Builds the handlers for one request from the real database, session and clock. Nothing
// runs at import time, so `next build` works with no environment.
export async function withStartupHandlers(run: (handlers: StartupHandlers) => Promise<Response>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const handlers = createStartupHandlers({
      service: createStartupService({
        repo: createDrizzleStartupRepository(getDatabase(env.databaseUrl)),
        now: () => new Date(),
        newId: () => crypto.randomUUID(),
        randomSuffix: () => randomSlugSuffix(),
      }),
      getUserId: async () => {
        const session = await getSession();
        return session?.user?.id ?? null;
      },
      appOrigin: env.appOrigin,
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
