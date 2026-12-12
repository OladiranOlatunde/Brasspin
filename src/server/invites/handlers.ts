import { clientIp } from "@/auth/signin-rate-limit";
import {
  INVITES_PER_ADDRESS_PER_DAY,
  INVITES_PER_FOUNDER_PER_DAY,
  INVITE_SIGNIN_LINK_PER_IP_PER_HOUR,
  INVITE_SIGNIN_LINK_PER_TOKEN_PER_HOUR,
  INVITE_TOKEN_LOOKUPS_PER_IP_PER_MINUTE,
} from "@/config/constants";
import { acceptInviteSchema, createInviteSchema, emptyInviteInputSchema } from "@/server/domain/invite-input";
import { issuesToDetails } from "@/server/domain/offer-input";
import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { invalid, json, readJson, readOptionalJson } from "@/server/http/json";
import { checkSameOrigin, hasJsonContentType } from "@/server/http/same-origin";
import type { BodySeal } from "@/server/idempotency/body-seal";
import type { IdempotencyRunner } from "@/server/idempotency/runner";
import type { InviteService, ServiceFailure } from "@/server/invites/service";
import { hashInviteToken } from "@/server/invites/token";
import type { LimitDecision } from "@/server/rate-limit/limiter";

// HTTP layer for the invite endpoints (ADR-038, proposed). Thin: it checks origin, session,
// idempotency and rate limits, parses, calls the service and shapes the response.

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

export type InviteHandlerDeps = {
  service: InviteService;
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
  idempotency: IdempotencyRunner;
  // Seals the stored response of create and resend: it carries the private link, which holds the raw token.
  sealResponse: BodySeal;
  // One fixed-window counter check; the runtime binds it to the database.
  limit: (request: { scope: string; value: string; limit: number; windowMs: number }) => Promise<LimitDecision>;
  // Keyed hash of the invited address, for the per-address counter (the raw address is never a key).
  hashAddress: (email: string) => string;
  // Sends the Auth.js sign-in email to this address, landing on this invite path afterwards. Throws when it cannot.
  sendSignInLink: (input: { email: string; invitePath: string }) => Promise<void>;
  // Runs work after the response has gone, so the time taken does not tell an open invite from any other.
  defer: (work: () => Promise<void>) => void;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };
// The token is a credential in the URL path: nothing may cache the answer or leak it by referrer.
const TOKEN_HEADERS = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" };

// The one answer the sign-in-link endpoint gives for every token outcome (ruling 14): same status, body and headers.
const SIGNIN_LINK_BODY = JSON.stringify({ status: "accepted" });
const signinLinkAccepted = () =>
  new Response(SIGNIN_LINK_BODY, {
    status: 202,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" },
  });

const failure = (result: ServiceFailure, requestId: string, headers?: Record<string, string>) =>
  errorResponse({ code: result.code as ApiErrorCode, message: result.message, details: result.details, extra: result.extra, headers, requestId });

const tooMany = (retryAfterSeconds: number, requestId: string) =>
  errorResponse({
    code: "rate_limited",
    message: "Too many requests. Try again later.",
    headers: { "retry-after": String(retryAfterSeconds) },
    requestId,
  });

export function createInviteHandlers(deps: InviteHandlerDeps) {
  // Origin, then the session: the order every state-changing endpoint uses (PRD 10.6.1).
  async function authenticate(request: Request, requestId: string): Promise<Response | { userId: string }> {
    const origin = checkSameOrigin(request, deps.appOrigin);
    if (!origin.ok) return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
    const userId = await deps.getUserId(request);
    if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
    return { userId };
  }

  // Counts a token lookup per client address, so a token cannot be guessed at speed. An address the
  // platform does not report shares one bucket rather than skipping the limit.
  async function limitTokenLookups(request: Request, requestId: string): Promise<Response | null> {
    const decision = await deps.limit({
      scope: "invite_token_ip",
      value: clientIp(request) ?? "unknown",
      limit: INVITE_TOKEN_LOOKUPS_PER_IP_PER_MINUTE,
      windowMs: MINUTE_MS,
    });
    return decision.allowed ? null : tooMany(decision.retryAfterSeconds, requestId);
  }

  async function noBody(request: Request, requestId: string): Promise<Response | null> {
    const body = await readOptionalJson(request);
    if (!body.ok) return invalid(requestId, [body.detail]);
    const parsed = emptyInviteInputSchema.safeParse(body.value);
    return parsed.success ? null : invalid(requestId, [{ field: "body", rule: "unknown_field", message: "This request takes no body." }]);
  }

  return {
    // POST /api/v1/offers/{id}/invites
    async create(request: Request, offerId: string): Promise<Response> {
      const requestId = newRequestId();
      const who = await authenticate(request, requestId);
      if (who instanceof Response) return who;
      if (!UUID.test(offerId)) return errorResponse({ code: "not_found", message: "Offer not found.", requestId });
      if (!hasJsonContentType(request)) {
        return invalid(requestId, [{ field: "content-type", rule: "content_type", message: "Send the request as application/json." }]);
      }
      return deps.idempotency({ userId: who.userId, request, requestId, required: true, seal: deps.sealResponse }, async () => {
        const body = await readJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        const parsed = createInviteSchema.safeParse(body.value);
        if (!parsed.success) return invalid(requestId, issuesToDetails(parsed.error));

        const founder = await deps.limit({ scope: "invite_founder", value: who.userId, limit: INVITES_PER_FOUNDER_PER_DAY, windowMs: DAY_MS });
        if (!founder.allowed) return tooMany(founder.retryAfterSeconds, requestId);
        const address = await deps.limit({
          scope: "invite_address",
          value: deps.hashAddress(parsed.data.email),
          limit: INVITES_PER_ADDRESS_PER_DAY,
          windowMs: DAY_MS,
        });
        if (!address.allowed) return tooMany(address.retryAfterSeconds, requestId);

        const result = await deps.service.createInvite(who.userId, offerId, parsed.data, requestId);
        return result.ok ? json(201, result.value, PRIVATE) : failure(result, requestId);
      });
    },

    // GET /api/v1/offers/{id}/invites
    async list(request: Request, offerId: string): Promise<Response> {
      const requestId = newRequestId();
      const userId = await deps.getUserId(request);
      if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
      if (!UUID.test(offerId)) return errorResponse({ code: "not_found", message: "Offer not found.", requestId });
      const result = await deps.service.listInvites(userId, offerId);
      return result.ok ? json(200, result.value, PRIVATE) : failure(result, requestId);
    },

    // POST /api/v1/offers/{id}/invites/{inviteId}/resend
    async resend(request: Request, offerId: string, inviteId: string): Promise<Response> {
      const requestId = newRequestId();
      const who = await authenticate(request, requestId);
      if (who instanceof Response) return who;
      if (!UUID.test(offerId) || !UUID.test(inviteId)) return errorResponse({ code: "not_found", message: "Invitation not found.", requestId });
      return deps.idempotency({ userId: who.userId, request, requestId, required: true, seal: deps.sealResponse }, async () => {
        const bad = await noBody(request, requestId);
        if (bad) return bad;
        const founder = await deps.limit({ scope: "invite_founder", value: who.userId, limit: INVITES_PER_FOUNDER_PER_DAY, windowMs: DAY_MS });
        if (!founder.allowed) return tooMany(founder.retryAfterSeconds, requestId);
        const result = await deps.service.resendInvite(who.userId, offerId, inviteId, requestId);
        return result.ok ? json(200, result.value, PRIVATE) : failure(result, requestId);
      });
    },

    // POST /api/v1/offers/{id}/invites/{inviteId}/revoke
    async revoke(request: Request, offerId: string, inviteId: string): Promise<Response> {
      const requestId = newRequestId();
      const who = await authenticate(request, requestId);
      if (who instanceof Response) return who;
      if (!UUID.test(offerId) || !UUID.test(inviteId)) return errorResponse({ code: "not_found", message: "Invitation not found.", requestId });
      return deps.idempotency({ userId: who.userId, request, requestId, required: true }, async () => {
        const bad = await noBody(request, requestId);
        if (bad) return bad;
        const result = await deps.service.revokeInvite(who.userId, offerId, inviteId, requestId);
        return result.ok ? json(200, result.value, PRIVATE) : failure(result, requestId);
      });
    },

    // GET /api/v1/invites/{token}: what the creator is looking at before signing in. No session needed.
    async view(request: Request, token: string): Promise<Response> {
      const requestId = newRequestId();
      const limited = await limitTokenLookups(request, requestId);
      if (limited) return limited;
      // A signed-in creator who already accepted gets a pointer to the deal; nobody else learns anything more.
      const result = await deps.service.viewInvite(token, await deps.getUserId(request));
      // The not-open answer carries the same two headers as the open one: the URL holds the credential either way.
      return result.ok ? json(200, result.value, TOKEN_HEADERS) : failure(result, requestId, TOKEN_HEADERS);
    },

    // POST /api/v1/invites/{token}/accept
    async accept(request: Request, token: string): Promise<Response> {
      const requestId = newRequestId();
      const who = await authenticate(request, requestId);
      if (who instanceof Response) return who;
      const limited = await limitTokenLookups(request, requestId);
      if (limited) return limited;
      return deps.idempotency({ userId: who.userId, request, requestId, required: true, routeScope: `/api/v1/invites/accept/${hashInviteToken(token)}` }, async () => {
        const body = await readOptionalJson(request);
        if (!body.ok) return invalid(requestId, [body.detail]);
        const parsed = acceptInviteSchema.safeParse(body.value ?? {});
        if (!parsed.success) return invalid(requestId, issuesToDetails(parsed.error));
        const result = await deps.service.acceptInvite(who.userId, token, parsed.data, requestId);
        if (!result.ok) return failure(result, requestId);
        return json(result.value.created ? 201 : 200, result.value, TOKEN_HEADERS);
      });
    },

    // POST /api/v1/invites/{token}/signin-link (ruling 14): email a sign-in link to the address locked on the invite.
    // No session (the creator is not signed in yet) and no Idempotency-Key (see the route audit): the two counters
    // bound repeats. Whatever the token is, the answer is the same 202, and the same work happens before it is
    // sent: origin check, both counters, one lookup. The email itself goes out after the response. The body, the
    // query string and every other header are ignored, so nothing the caller sends can choose the address.
    async signinLink(request: Request, token: string): Promise<Response> {
      const requestId = newRequestId();
      const origin = checkSameOrigin(request, deps.appOrigin);
      if (!origin.ok) return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
      const byAddress = await deps.limit({
        scope: "invite_signin_ip",
        value: clientIp(request) ?? "unknown",
        limit: INVITE_SIGNIN_LINK_PER_IP_PER_HOUR,
        windowMs: HOUR_MS,
      });
      const byToken = await deps.limit({
        scope: "invite_signin_token",
        value: hashInviteToken(token),
        limit: INVITE_SIGNIN_LINK_PER_TOKEN_PER_HOUR,
        windowMs: HOUR_MS,
      });
      const email = await deps.service.signinTarget(token);
      if (email !== null && byAddress.allowed && byToken.allowed) {
        deps.defer(async () => {
          try {
            await deps.sendSignInLink({ email, invitePath: `/invite/${token}` });
          } catch (error) {
            // Name and code only: an error message could carry the link or the address.
            const { name, code } = (error ?? {}) as { name?: string; code?: string };
            console.error(JSON.stringify({ event: "invite.signin_link_failed", request_id: requestId, name, code }));
          }
        });
      }
      return signinLinkAccepted();
    },

    // POST /api/v1/invites/{token}/decline and /stop: the link is the credential, so no session.
    // Same-origin is still required (a cross-site form must not decline on someone's behalf).
    async decline(request: Request, token: string): Promise<Response> {
      return answerByToken(request, token, "decline");
    },
    async stop(request: Request, token: string): Promise<Response> {
      return answerByToken(request, token, "stop");
    },
  };

  async function answerByToken(request: Request, token: string, kind: "decline" | "stop"): Promise<Response> {
    const requestId = newRequestId();
    const origin = checkSameOrigin(request, deps.appOrigin);
    if (!origin.ok) return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
    const limited = await limitTokenLookups(request, requestId);
    if (limited) return limited;
    const bad = await noBody(request, requestId);
    if (bad) return bad;
    const result = kind === "decline" ? await deps.service.declineInvite(token, requestId) : await deps.service.stopInvites(token, requestId);
    // The not-open answer carries the same two headers as the open one: the URL holds the credential either way.
      return result.ok ? json(200, result.value, TOKEN_HEADERS) : failure(result, requestId, TOKEN_HEADERS);
  }
}

export type InviteHandlers = ReturnType<typeof createInviteHandlers>;
