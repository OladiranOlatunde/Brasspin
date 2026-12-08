import "server-only";
import { getSession } from "@/auth";
import { EnvError, readRuntimeEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createReceiptHandlers, type ReceiptHandlers } from "@/server/receipts/handlers";
import { createDrizzleReceiptRepository } from "@/server/receipts/repository.drizzle";
import { createReceiptService } from "@/server/receipts/service";

// Builds the handlers for one request from the real database and session. Nothing runs at import
// time, so `next build` works with no environment.
export async function withReceiptHandlers(run: (handlers: ReceiptHandlers) => Promise<Response>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const db = getDatabase(env.databaseUrl);
    const handlers = createReceiptHandlers({
      service: createReceiptService({ repo: createDrizzleReceiptRepository(db) }),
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
