// One way for the browser to call our own /api/v1 (PRD 10.6.1). Same origin, so the browser itself sends the Origin and
// Sec-Fetch-Site headers the server checks. A mutation carries an Idempotency-Key; the caller keeps the key for a retry
// of the same action, so pressing twice or retrying after a lost response never does it twice.
export type ApiResponse = { status: number; body: unknown };
export type Send = (input: string, init?: RequestInit) => Promise<Response>;

export async function apiCall(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown; idempotencyKey?: string },
  send: Send = (input, requestInit) => fetch(input, requestInit),
): Promise<ApiResponse | "network"> {
  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (init.body !== undefined) headers["Content-Type"] = "application/json";
    if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;
    const response = await send(path, {
      method: init.method,
      credentials: "same-origin",
      cache: "no-store",
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { status: response.status, body };
  } catch {
    return "network";
  }
}

type ErrorBody = { error?: { code?: unknown; details?: unknown } };

// The code of the PRD error envelope, or null when the body is not one.
export function errorCodeOf(body: unknown): string | null {
  const code = (body as ErrorBody | null)?.error?.code;
  return typeof code === "string" ? code : null;
}

// `details.reason` on a state conflict (for example "seats_taken").
export function errorReasonOf(body: unknown): string | null {
  const details = (body as ErrorBody | null)?.error?.details;
  const reason = typeof details === "object" && details !== null ? (details as { reason?: unknown }).reason : undefined;
  return typeof reason === "string" ? reason : null;
}

// Field names a validation error points at, in order.
export function errorFieldsOf(body: unknown): string[] {
  const details = (body as ErrorBody | null)?.error?.details;
  if (!Array.isArray(details)) return [];
  return details.flatMap((item) => (typeof (item as { field?: unknown })?.field === "string" ? [(item as { field: string }).field] : []));
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
