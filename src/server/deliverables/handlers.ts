import {
  changesInputSchema,
  draftInputSchema,
  emptyInputSchema,
  extensionInputSchema,
  fixInputSchema,
  postInputSchema,
} from "@/server/domain/deliverable-input";
import { issuesToDetails } from "@/server/domain/offer-input";
import { errorResponse, newRequestId, type ApiErrorCode } from "@/server/http/error-response";
import { invalid, json, readJson, readOptionalJson } from "@/server/http/json";
import { checkSameOrigin, hasJsonContentType } from "@/server/http/same-origin";
import type { IdempotencyRunner } from "@/server/idempotency/runner";
import type { DeliverableService, DeliverableServiceFailure, ServiceResult } from "@/server/deliverables/service";

// HTTP layer for the deliverable endpoints (PRD 10.6.2, 10.6.3). Thin: it checks the request,
// calls the service, and turns the result into a response. No business rule lives here.

export type DeliverableHandlerDeps = {
  service: DeliverableService;
  getUserId: (request: Request) => Promise<string | null>;
  appOrigin: string;
  // Honoured when the client sends Idempotency-Key. Not required: the PRD's required list
  // (R15) names publish and the statement endpoints only.
  idempotency: IdempotencyRunner;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A deliverable belongs to two people, so no shared cache may keep it.
const PRIVATE = { "cache-control": "private, no-store", vary: "Cookie" };

const failure = (result: DeliverableServiceFailure, requestId: string) =>
  errorResponse({
    code: result.code as ApiErrorCode,
    message: result.message,
    details: result.details,
    extra: result.extra,
    requestId,
  });

type Body = { ok: true; value: unknown } | { ok: false; response: Response };

export function createDeliverableHandlers(deps: DeliverableHandlerDeps) {
  // Same-origin, then the session, then the id: the order every state-changing endpoint uses.
  async function guard(request: Request, id: string, requestId: string): Promise<Response | { userId: string }> {
    const origin = checkSameOrigin(request, deps.appOrigin);
    if (!origin.ok) return errorResponse({ code: "forbidden", message: "This request must come from the app.", requestId });
    const userId = await deps.getUserId(request);
    if (userId === null) return errorResponse({ code: "unauthorized", message: "Sign in to continue.", requestId });
    if (!UUID.test(id)) return errorResponse({ code: "not_found", message: "Deliverable not found.", requestId });
    return { userId };
  }

  async function parse<T>(
    request: Request,
    requestId: string,
    schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: Parameters<typeof issuesToDetails>[0] } },
    required: boolean,
  ): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
    let body: Body;
    if (required) {
      if (!hasJsonContentType(request)) {
        return {
          ok: false,
          response: invalid(requestId, [{ field: "content-type", rule: "content_type", message: "Send the request as application/json." }]),
        };
      }
      const read = await readJson(request);
      body = read.ok ? { ok: true, value: read.value } : { ok: false, response: invalid(requestId, [read.detail]) };
    } else {
      const read = await readOptionalJson(request);
      body = read.ok ? { ok: true, value: read.value } : { ok: false, response: invalid(requestId, [read.detail]) };
    }
    if (!body.ok) return body;
    const parsed = schema.safeParse(body.value);
    if (!parsed.success) return { ok: false, response: invalid(requestId, issuesToDetails(parsed.error)) };
    return { ok: true, data: parsed.data };
  }

  // One shape for every endpoint: guard, idempotency, parse, call, answer.
  async function run<T, V>(
    request: Request,
    id: string,
    options: {
      schema: Parameters<typeof parse<T>>[2];
      bodyRequired: boolean;
      call: (userId: string, data: T, requestId: string) => Promise<ServiceResult<V>>;
      status: number;
    },
  ): Promise<Response> {
    const requestId = newRequestId();
    const who = await guard(request, id, requestId);
    if (who instanceof Response) return who;
    return deps.idempotency({ userId: who.userId, request, requestId, required: false }, async () => {
      const parsed = await parse(request, requestId, options.schema, options.bodyRequired);
      if (!parsed.ok) return parsed.response;
      const result = await options.call(who.userId, parsed.data, requestId);
      return result.ok ? json(options.status, result.value, PRIVATE) : failure(result, requestId);
    });
  }

  const none = { schema: emptyInputSchema, bodyRequired: false } as const;

  return {
    // POST /api/v1/deliverables/{id}/draft
    draft: (request: Request, id: string) =>
      run(request, id, { schema: draftInputSchema, bodyRequired: true, status: 200, call: (userId, data, rid) => deps.service.submitDraft(userId, id, data, rid) }),
    // POST /api/v1/deliverables/{id}/draft/approve
    approveDraft: (request: Request, id: string) =>
      run(request, id, { ...none, status: 200, call: (userId, _data, rid) => deps.service.approveDraft(userId, id, rid) }),
    // POST /api/v1/deliverables/{id}/draft/changes
    requestChanges: (request: Request, id: string) =>
      run(request, id, { schema: changesInputSchema, bodyRequired: true, status: 200, call: (userId, data, rid) => deps.service.requestChanges(userId, id, data.note, rid) }),
    // POST /api/v1/deliverables/{id}/posts
    logPost: (request: Request, id: string) =>
      run(request, id, { schema: postInputSchema, bodyRequired: true, status: 201, call: (userId, data, rid) => deps.service.logPost(userId, id, data, rid) }),
    // POST /api/v1/deliverables/{id}/approve
    approve: (request: Request, id: string) =>
      run(request, id, { ...none, status: 200, call: (userId, _data, rid) => deps.service.approve(userId, id, rid) }),
    // POST /api/v1/deliverables/{id}/fix
    requestFix: (request: Request, id: string) =>
      run(request, id, { schema: fixInputSchema, bodyRequired: false, status: 200, call: (userId, data, rid) => deps.service.requestFix(userId, id, data.note, rid) }),
    // POST /api/v1/deliverables/{id}/extension
    requestExtension: (request: Request, id: string) =>
      run(request, id, { schema: extensionInputSchema, bodyRequired: true, status: 201, call: (userId, data, rid) => deps.service.requestExtension(userId, id, data, rid) }),
    // POST /api/v1/deliverables/{id}/extension/accept
    acceptExtension: (request: Request, id: string) =>
      run(request, id, { ...none, status: 200, call: (userId, _data, rid) => deps.service.acceptExtension(userId, id, rid) }),
    // POST /api/v1/deliverables/{id}/extension/decline
    declineExtension: (request: Request, id: string) =>
      run(request, id, { ...none, status: 200, call: (userId, _data, rid) => deps.service.declineExtension(userId, id, rid) }),
    // POST /api/v1/deliverables/{id}/resubmit
    resubmit: (request: Request, id: string) =>
      run(request, id, { schema: postInputSchema, bodyRequired: true, status: 200, call: (userId, data, rid) => deps.service.resubmit(userId, id, data, rid) }),
  };
}

export type DeliverableHandlers = ReturnType<typeof createDeliverableHandlers>;
