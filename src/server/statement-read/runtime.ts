import "server-only";
import { getSession } from "@/auth";
import { EnvError, readRuntimeEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createStatementReadHandlers, type StatementReadHandlers } from "@/server/statement-read/handlers";
import { createDrizzleStatementReadRepository } from "@/server/statement-read/repository.drizzle";
import { createStatementReadService } from "@/server/statement-read/service";

// Builds the handlers for one request from the real database and session. Nothing runs at import
// time, so `next build` works with no environment.
export async function withStatementReadHandlers(run: (handlers: StatementReadHandlers) => Promise<Response>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const handlers = createStatementReadHandlers({
      service: createStatementReadService({ repo: createDrizzleStatementReadRepository(getDatabase(env.databaseUrl)) }),
      getUserId: async () => (await getSession())?.user?.id ?? null,
    });
    return await run(handlers);
  } catch (error) {
    if (error instanceof EnvError) {
      console.error(JSON.stringify({ event: "api.misconfigured", request_id: requestId, variables: error.variables }));
      return errorResponse({ code: "internal_error", message: "The server is not configured correctly.", requestId });
    }
    const { name, code } = (error ?? {}) as { name?: string; code?: string };
    console.error(JSON.stringify({ event: "api.unhandled_error", request_id: requestId, name, code }));
    return errorResponse({ code: "internal_error", message: "Something went wrong.", requestId });
  }
}
