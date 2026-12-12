import { createHash } from "node:crypto";
import {
  IDEMPOTENCY_IN_FLIGHT_SECONDS,
  IDEMPOTENCY_KEY_MAX_LENGTH,
  IDEMPOTENCY_KEY_TTL_HOURS,
} from "@/config/constants";
import { canonicalJson } from "@/server/domain/canonical-json";
import { errorResponse } from "@/server/http/error-response";
import type { BodySeal } from "@/server/idempotency/body-seal";
import type { IdempotencyStore } from "@/server/idempotency/store";

// Idempotency-Key for publish, accept and the statement POSTs (OQ-56 approved, ADR-016 2.3, PRD
// 10.6.1). Scope is user + route + key. The rules, in order:
//   1. No header: 422 validation_error when the endpoint requires it; otherwise run without a key.
//   2. A malformed key (empty, too long, not printable ASCII): 422.
//   3. Same key, same body, finished: replay the stored 2xx response; the handler does not run.
//   4. Same key, different body: 422 validation_error. The key is not usable for another request.
//   5. Same key, still running: 409 state_conflict.
//   6. Otherwise run the handler once. A 2xx is stored; any other outcome frees the key, so the
//      client can fix the request and retry with the same key. A throw frees it too.
// Keys expire after IDEMPOTENCY_KEY_TTL_HOURS. A request still running after
// IDEMPOTENCY_IN_FLIGHT_SECONDS is treated as dead, so a killed function cannot lock a key.

export const IDEMPOTENCY_HEADER = "Idempotency-Key";

export type IdempotentCall = {
  userId: string;
  request: Request;
  requestId: string;
  required: boolean;
  // The route part of the key. Defaults to the request path. A route whose path carries a credential (an invite
  // token) must pass a label without it, or the credential is stored in the key.
  routeScope?: string;
  // When set, the stored response body is sealed and opened again on replay, so a response that carries a
  // credential is never stored as plain text. Replays still return the original body.
  seal?: BodySeal;
};

export type IdempotencyRunner = (call: IdempotentCall, run: () => Promise<Response>) => Promise<Response>;

export type IdempotencyDeps = {
  store: IdempotencyStore;
  now: () => Date;
  // Housekeeping failures are reported and never block the request.
  onHousekeepingError: (error: unknown) => void;
};

const HOUR_MS = 60 * 60 * 1000;
// Printable ASCII, no spaces: what a UUID or a random token looks like.
const KEY_SHAPE = /^[\x21-\x7e]+$/;

const refuse = (requestId: string, rule: string, message: string, code: "validation_error" | "state_conflict" = "validation_error") =>
  errorResponse({
    code,
    message,
    details: [{ field: IDEMPOTENCY_HEADER, rule, message }],
    requestId,
  });

// SHA-256 of the body. A JSON body is hashed in canonical form, so key order and spacing do not
// make two identical requests look different; anything else is hashed as it is.
export function hashRequestBody(text: string): string {
  let normalised = text;
  try {
    normalised = canonicalJson(JSON.parse(text));
  } catch {
    // Not JSON (or empty): hash the raw text.
  }
  return createHash("sha256").update(normalised).digest("hex");
}

export function createIdempotencyRunner(deps: IdempotencyDeps): IdempotencyRunner {
  return async ({ userId, request, requestId, required, routeScope, seal }, run) => {
    const key = request.headers.get(IDEMPOTENCY_HEADER);
    if (key === null) {
      if (required) return refuse(requestId, "required", "Send an Idempotency-Key header with this request.");
      return run();
    }
    if (key.length === 0 || key.length > IDEMPOTENCY_KEY_MAX_LENGTH || !KEY_SHAPE.test(key)) {
      return refuse(
        requestId,
        "format",
        `The Idempotency-Key must be 1 to ${IDEMPOTENCY_KEY_MAX_LENGTH} printable characters with no spaces.`,
      );
    }

    const scope = { userId, route: routeScope ?? new URL(request.url).pathname, key };
    const requestHash = hashRequestBody(await request.clone().text());
    const now = deps.now();

    const claim = await deps.store.claim({
      ...scope,
      requestHash,
      now,
      expiresAt: new Date(now.getTime() + IDEMPOTENCY_KEY_TTL_HOURS * HOUR_MS),
      staleBefore: new Date(now.getTime() - IDEMPOTENCY_IN_FLIGHT_SECONDS * 1000),
    });

    if (!claim.claimed) {
      const { existing } = claim;
      if (existing.requestHash !== requestHash) {
        return refuse(requestId, "key_reused", "This Idempotency-Key was already used with a different request body.");
      }
      if (existing.status === "completed" && existing.response) {
        const replayBody = seal ? seal.open(existing.response.body) : existing.response.body;
        // Sealed under a key we no longer hold: the answer cannot be given again. Say so, never guess.
        if (replayBody === null) {
          return refuse(requestId, "unreplayable", "This request was already processed, but its first answer can no longer be repeated. Check before sending it again.", "state_conflict");
        }
        return new Response(replayBody, {
          status: existing.response.status,
          headers: {
            "content-type": existing.response.contentType,
            "cache-control": "private, no-store",
            vary: "Cookie",
            "idempotent-replayed": "true",
          },
        });
      }
      return refuse(requestId, "in_progress", "A request with this Idempotency-Key is still being processed.", "state_conflict");
    }

    // Expired keys are dead weight. Awaited, because a serverless function may be frozen the
    // moment it responds; an indexed delete of a few rows. A failure is reported, not fatal.
    await deps.store.purgeExpired(now).catch(deps.onHousekeepingError);

    let response: Response;
    try {
      response = await run();
    } catch (error) {
      await deps.store.release(scope, requestHash).catch(deps.onHousekeepingError);
      throw error;
    }

    if (response.status >= 200 && response.status < 300) {
      try {
        await deps.store.complete(scope, requestHash, {
          status: response.status,
          body: seal ? seal.seal(await response.clone().text()) : await response.clone().text(),
          contentType: response.headers.get("content-type") ?? "application/json",
        });
      } catch (error) {
        // The work is done and the client gets its answer. The key stays "in progress" until it
        // is declared dead, and a retry after that re-runs a handler that is itself idempotent.
        deps.onHousekeepingError(error);
      }
    } else {
      await deps.store.release(scope, requestHash).catch(deps.onHousekeepingError);
    }
    return response;
  };
}
