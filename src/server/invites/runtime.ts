import "server-only";
import { after } from "next/server";
import { getSession, handlers as authHandlers } from "@/auth";
import { requestEmailSignIn } from "@/auth/email-signin";
import { RATE_LIMIT_RETENTION_HOURS } from "@/config/constants";
import { EnvError, readInviteEnv, readReturnToEnv, readRateLimitEnv, readRuntimeEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createBodySeal } from "@/server/idempotency/body-seal";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";
import { signReturnTo } from "@/server/auth/return-to";
import { createInviteHandlers, type InviteHandlers } from "@/server/invites/handlers";
import { createDrizzleInviteRepository } from "@/server/invites/repository.drizzle";
import { createInviteService } from "@/server/invites/service";
import { hashInviteeEmail, newInviteToken } from "@/server/invites/token";
import { buildEntitlementService } from "@/server/passes/runtime";
import { randomSlugSuffix } from "@/server/offers/slug";
import { consumeLimit } from "@/server/rate-limit/limiter";
import { createRateLimitStore } from "@/server/rate-limit/repository.drizzle";

const HOUR_MS = 3_600_000;

// Builds the handlers for one request from the real database, session and clock. Nothing runs at
// import time, so `next build` works with no environment.
export async function withInviteHandlers(run: (handlers: InviteHandlers) => Promise<Response>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const invite = readInviteEnv();
    const limits = readRateLimitEnv();
    const db = getDatabase(env.databaseUrl);
    const now = () => new Date();
    const handlers = createInviteHandlers({
      service: createInviteService({
        repo: createDrizzleInviteRepository(db),
        now,
        newId: () => crypto.randomUUID(),
        newToken: newInviteToken,
        hashSecret: invite.hashSecret,
        randomSuffix: () => randomSlugSuffix(),
        passes: buildEntitlementService(db, env.appOrigin),
      }),
      getUserId: async () => (await getSession())?.user?.id ?? null,
      appOrigin: env.appOrigin,
      sealResponse: createBodySeal(invite.hashSecret),
      idempotency: createIdempotencyRunner({
        store: createIdempotencyStore(db),
        now,
        onHousekeepingError: (error) => {
          const { name, code } = (error ?? {}) as { name?: string; code?: string };
          console.error(JSON.stringify({ event: "idempotency.housekeeping_failed", name, code }));
        },
      }),
      limit: (request) =>
        consumeLimit(
          {
            store: createRateLimitStore(db),
            secret: limits.secret,
            now,
            retentionMs: RATE_LIMIT_RETENTION_HOURS * HOUR_MS,
            onPurgeError: (error) => {
              const { name, code } = (error ?? {}) as { name?: string; code?: string };
              console.error(JSON.stringify({ event: "rate_limit.purge_failed", name, code }));
            },
          },
          request,
        ),
      hashAddress: (email) => hashInviteeEmail(invite.hashSecret, email),
      // The callback is a signed return path (ADR-025) built here from the invite path, never from the request.
      sendSignInLink: ({ email, invitePath }) =>
        requestEmailSignIn(authHandlers, {
          appOrigin: env.appOrigin,
          email,
          callbackUrl: signReturnTo(invitePath, { secret: readReturnToEnv().secret, now }),
        }),
      defer: (work) => after(work),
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
