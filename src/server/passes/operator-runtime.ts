import "server-only";
import { EnvError, readOperatorEnv, readRuntimeEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createOperatorPassHandler, type OperatorPassHandler } from "@/server/passes/operator-handler";
import { buildEntitlementService } from "@/server/passes/runtime";

// Without OPERATOR_SECRET the endpoint answers 500 and does nothing: it never runs open.
export async function withOperatorPassHandler(run: (handler: OperatorPassHandler) => Promise<Response>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readOperatorEnv();
    const db = getDatabase(env.databaseUrl);
    return await run(createOperatorPassHandler({ operatorSecret: env.operatorSecret, service: buildEntitlementService(db, readRuntimeEnv().appOrigin) }));
  } catch (error) {
    if (error instanceof EnvError) {
      console.error(JSON.stringify({ event: "operator.misconfigured", request_id: requestId, variables: error.variables }));
      return errorResponse({ code: "internal_error", message: "The server is not configured correctly.", requestId });
    }
    const { name, code } = (error ?? {}) as { name?: string; code?: string };
    console.error(JSON.stringify({ event: "operator.unhandled_error", request_id: requestId, name, code }));
    return errorResponse({ code: "internal_error", message: "Something went wrong.", requestId });
  }
}
