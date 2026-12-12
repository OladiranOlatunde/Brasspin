import "server-only";
import { EnvError, readRuntimeEnv, readTickEnv, readYoutubeApiKey } from "@/config/env";
import { isFeatureEnabled } from "@/config/feature-flags";
import { getDatabase } from "@/db/client";
import { createDrizzleAcknowledgementRepository } from "@/server/acknowledgement/repository.drizzle";
import { createAcknowledgementElapse } from "@/server/acknowledgement/service";
import { createDrizzleDealRepository } from "@/server/deals/repository.drizzle";
import { createDrizzleDeliverableRepository } from "@/server/deliverables/repository.drizzle";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createDrizzleInviteRepository } from "@/server/invites/repository.drizzle";
import { buildEntitlementService } from "@/server/passes/runtime";
import { createDrizzleMeasuringRepository } from "@/server/measuring/repository.drizzle";
import { createMeasuringStart } from "@/server/measuring/run";
import { createDrizzleStatementRunRepository } from "@/server/statements/repository.drizzle";
import { createDrizzlePaymentReminderRepository } from "@/server/statements/payment-reminders.drizzle";
import { createPaymentReminders } from "@/server/statements/payment-reminders";
import { createStatementRun } from "@/server/statements/run";
import { createYoutubeClient } from "@/server/youtube/client";
import { createDrizzleLiveCheckRepository } from "@/server/youtube/repository.drizzle";
import { createTickHandler, type TickHandler } from "@/server/tick/handler";
import { createDrizzleTickRepository } from "@/server/tick/repository.drizzle";
import { createTickService } from "@/server/tick/service";

// Builds the handler for one request from the real database and clock. Nothing runs at import
// time. Without CRON_SECRET the endpoint answers 500 and does nothing: it never runs open.
export async function withTickHandler(run: (handler: TickHandler) => Promise<Response>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readTickEnv();
    const db = getDatabase(env.databaseUrl);
    const started = Date.now();
    const youtubeKey = readYoutubeApiKey();
    return await run(
      createTickHandler({
        cronSecret: env.cronSecret,
        service: createTickService({
          repo: createDrizzleTickRepository(db),
          deals: createDrizzleDealRepository(db),
          deliverables: createDrizzleDeliverableRepository(db),
          liveCheck: {
            repo: createDrizzleLiveCheckRepository(db),
            client: youtubeKey ? createYoutubeClient({ apiKey: youtubeKey }) : null,
            now: () => new Date(),
          },
          invites: createDrizzleInviteRepository(db),
          measuring: createMeasuringStart({ repo: createDrizzleMeasuringRepository(db) }),
          acknowledgementWindow: createAcknowledgementElapse({ repo: createDrizzleAcknowledgementRepository(db) }),
          statements: createStatementRun({ repo: createDrizzleStatementRunRepository(db), newSettlementId: () => crypto.randomUUID() }),
          paymentReminders: createPaymentReminders({ repo: createDrizzlePaymentReminderRepository(db) }),
          applicationsEnabled: () => isFeatureEnabled("applications"),
          passes: buildEntitlementService(db, readRuntimeEnv().appOrigin),
          clock: { now: () => new Date(), elapsedMs: () => Date.now() - started },
          newRequestId: () => crypto.randomUUID(),
        }),
      }),
    );
  } catch (error) {
    if (error instanceof EnvError) {
      console.error(JSON.stringify({ event: "tick.misconfigured", request_id: requestId, variables: error.variables }));
      return errorResponse({ code: "internal_error", message: "The server is not configured correctly.", requestId });
    }
    const { name, code } = (error ?? {}) as { name?: string; code?: string };
    console.error(JSON.stringify({ event: "tick.unhandled_error", request_id: requestId, name, code }));
    return errorResponse({ code: "internal_error", message: "Something went wrong.", requestId });
  }
}
