import "server-only";
import { after } from "next/server";
import { EnvError, readRuntimeEnv, readTrackingEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { newRequestId } from "@/server/http/error-response";
import { createTryHandlers, type TryHandlers, type TryResult } from "@/server/tracking/handlers";
import { createDrizzleTrackingRepository } from "@/server/tracking/repository.drizzle";
import { createTryService } from "@/server/tracking/service";
import type { WrapperLoad } from "@/server/tracking/wrapper";
import { createVisitorHasher } from "@/server/tracking/visitor-hash";

const log = (entry: Record<string, unknown>) => console.error(JSON.stringify(entry));

// The link page's loader (/try/{code}/link). Called by the page, a server component. It reads and
// writes nothing else, sets no cookie and counts no view. A database or configuration failure
// throws, so the page's error boundary answers, rather than showing "not found" for a live link.
export async function loadWrapper(code: string): Promise<WrapperLoad> {
  const env = readRuntimeEnv();
  const tracking = readTrackingEnv();
  const service = createTryService({
    repo: createDrizzleTrackingRepository(getDatabase(env.databaseUrl)),
    now: () => new Date(),
    randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
    hashVisitor: createVisitorHasher(tracking.saltSecret),
  });
  return service.loadWrapper(code);
}

// Builds the handlers for one request from the real database and clock, runs one, and schedules
// the click write for after the response. Nothing runs at import time, so `next build` needs no
// environment. The response never carries a cookie and never waits for the click write.
export async function runTry(run: (handlers: TryHandlers) => Promise<TryResult>): Promise<Response> {
  const requestId = newRequestId();
  try {
    const env = readRuntimeEnv();
    const tracking = readTrackingEnv();
    const handlers = createTryHandlers({
      service: createTryService({
        repo: createDrizzleTrackingRepository(getDatabase(env.databaseUrl)),
        now: () => new Date(),
        randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
        hashVisitor: createVisitorHasher(tracking.saltSecret),
      }),
      log,
    });
    const { response, afterResponse } = await run(handlers);
    if (afterResponse) after(afterResponse);
    return response;
  } catch (error) {
    if (error instanceof EnvError) {
      log({ event: "api.misconfigured", request_id: requestId, variables: error.variables });
    } else {
      const { name, code } = (error ?? {}) as { name?: string; code?: string };
      log({ event: "try.unhandled_error", request_id: requestId, name, code });
    }
    return new Response("This link is temporarily unavailable.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "retry-after": "30" },
    });
  }
}
