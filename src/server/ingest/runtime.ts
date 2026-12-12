import "server-only";
import { EnvError, readIngestEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createIngestHandler } from "@/server/ingest/handler";
import { createDrizzleIngestRepository } from "@/server/ingest/repository.drizzle";
import { createIngestService } from "@/server/ingest/service";

const log = (entry: Record<string, unknown>) => console.error(JSON.stringify(entry));

// Builds the handler for one request from the environment. Nothing runs at import time, so `next build` needs no
// environment. A missing variable answers 500 and names the variable, never its value.
export async function runIngest(request: Request): Promise<Response> {
  try {
    const env = readIngestEnv();
    const handler = createIngestHandler({
      service: createIngestService({
        repo: createDrizzleIngestRepository(getDatabase(env.databaseUrl)),
        secretKey: env.secretKey,
        now: () => new Date(),
      }),
      log,
    });
    return await handler(request);
  } catch (error) {
    const requestId = newRequestId();
    if (error instanceof EnvError) log({ event: "api.misconfigured", request_id: requestId, variables: error.variables });
    else {
      const { name, code } = (error ?? {}) as { name?: string; code?: string };
      log({ event: "ingest.unhandled_error", request_id: requestId, name, code });
    }
    return errorResponse({ code: "internal_error", message: "The server is not configured correctly.", requestId, headers: { "cache-control": "no-store" } });
  }
}
