import "server-only";
import { getSession } from "@/auth";
import { RATE_LIMIT_RETENTION_HOURS } from "@/config/constants";
import { EnvError, readCheckoutEnv, readRateLimitEnv, readRuntimeEnv, readWebhookEnv } from "@/config/env";
import { getDatabase, type Database } from "@/db/client";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";
import { createCheckoutClient, type CheckoutClient } from "@/server/passes/checkout-client";
import { createPassHandlers, createWebhookHandler, type PassHandlers } from "@/server/passes/handlers";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { createPassService, type PassService } from "@/server/passes/service";
import { consumeLimit } from "@/server/rate-limit/limiter";
import { createRateLimitStore } from "@/server/rate-limit/repository.drizzle";

const HOUR_MS = 3_600_000;
const reportError = (event: string, requestId: string, error: unknown) => {
  const { name, code } = (error ?? {}) as { name?: string; code?: string };
  console.error(JSON.stringify({ event, request_id: requestId, name, code }));
};

// A pass service that only answers entitlement and seat questions (publishing, deals, the tick). It
// needs no payment keys, so a missing key cannot stop an offer from being published.
export function buildEntitlementService(db: Database, appOrigin: string): PassService {
  const unavailable: CheckoutClient = {
    create: async () => {
      throw new Error("checkout is not configured for this service");
    },
  };
  return createPassService({
    repo: createDrizzlePassRepository(db),
    checkout: unavailable,
    products: { campaign: "", founding: "" },
    appOrigin,
    now: () => new Date(),
    newId: () => crypto.randomUUID(),
  });
}

function handleError(error: unknown, requestId: string): Response {
  if (error instanceof EnvError) {
    console.error(JSON.stringify({ event: "api.misconfigured", request_id: requestId, variables: error.variables }));
    return errorResponse({ code: "internal_error", message: "The server is not configured correctly.", requestId });
  }
  reportError("api.unhandled_error", requestId, error);
  return errorResponse({ code: "internal_error", message: "Something went wrong.", requestId });
}

// The public seat counter needs only the database.
export async function withSeatHandlers(run: (handlers: PassHandlers) => Promise<Response>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const db = getDatabase(env.databaseUrl);
    return await run(
      createPassHandlers({
        service: buildEntitlementService(db, env.appOrigin),
        getUserId: async () => null,
        appOrigin: env.appOrigin,
        idempotency: createIdempotencyRunner({ store: createIdempotencyStore(db), now: () => new Date(), onHousekeepingError: () => {} }),
        limit: async () => ({ allowed: true, remaining: 0 }),
      }),
    );
  } catch (error) {
    return handleError(error, requestId);
  }
}

export async function withPassHandlers(run: (handlers: PassHandlers) => Promise<Response>, options: { checkout: boolean }): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const db = getDatabase(env.databaseUrl);
    const now = () => new Date();
    const checkout = options.checkout ? readCheckoutEnv() : null;
    const limits = checkout ? readRateLimitEnv() : null;
    const service = checkout
      ? createPassService({
          repo: createDrizzlePassRepository(db),
          checkout: createCheckoutClient({ accessToken: checkout.accessToken }),
          products: { campaign: checkout.campaignProductId, founding: checkout.foundingProductId },
          appOrigin: env.appOrigin,
          now,
          newId: () => crypto.randomUUID(),
        })
      : buildEntitlementService(db, env.appOrigin);
    return await run(
      createPassHandlers({
        service,
        getUserId: async () => (await getSession())?.user?.id ?? null,
        appOrigin: env.appOrigin,
        idempotency: createIdempotencyRunner({
          store: createIdempotencyStore(db),
          now,
          onHousekeepingError: (error) => reportError("idempotency.housekeeping_failed", requestId, error),
        }),
        limit: async (request) =>
          limits === null
            ? { allowed: true, remaining: 0 }
            : consumeLimit(
            {
              store: createRateLimitStore(db),
              secret: limits.secret,
              now,
              retentionMs: RATE_LIMIT_RETENTION_HOURS * HOUR_MS,
              onPurgeError: (error) => reportError("rate_limit.purge_failed", requestId, error),
            },
            request,
          ),
      }),
    );
  } catch (error) {
    return handleError(error, requestId);
  }
}

// The webhook needs the webhook secret and the database, not the checkout keys.
export async function withWebhookHandler(request: Request): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readWebhookEnv();
    const runtime = readRuntimeEnv();
    const db = getDatabase(env.databaseUrl);
    return await createWebhookHandler({ service: buildEntitlementService(db, runtime.appOrigin), secret: env.secret, now: () => new Date() })(request);
  } catch (error) {
    return handleError(error, requestId);
  }
}
