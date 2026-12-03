// The PRD error envelope (PRD 10.6.1). Pure: builds a standard Response, nothing else.

export type ApiErrorCode =
  | "unauthorized"
  | "payment_required"
  | "forbidden"
  | "not_found"
  | "state_conflict"
  | "validation_error"
  | "rate_limited"
  | "internal_error";

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  unauthorized: 401,
  payment_required: 402,
  forbidden: 403,
  not_found: 404,
  state_conflict: 409,
  validation_error: 422,
  rate_limited: 429,
  internal_error: 500,
};

export type ApiErrorInit = {
  code: ApiErrorCode;
  message: string;
  details?: unknown;
  requestId?: string;
  headers?: Record<string, string>;
  // Fields that sit beside `error` in the body, such as the 402 response's amount_cents (PRD 10.6.3).
  extra?: Record<string, unknown>;
};

export function newRequestId(): string {
  return `req_${crypto.randomUUID().replaceAll("-", "").slice(0, 8)}`;
}

export function errorResponse(init: ApiErrorInit): Response {
  const body = {
    error: {
      code: init.code,
      message: init.message,
      ...(init.details === undefined ? {} : { details: init.details }),
      request_id: init.requestId ?? newRequestId(),
    },
    ...init.extra,
  };
  return new Response(JSON.stringify(body), {
    status: STATUS_BY_CODE[init.code],
    headers: { "content-type": "application/json; charset=utf-8", ...init.headers },
  });
}
