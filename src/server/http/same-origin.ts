// CSRF check for state-changing requests (PRD 10.6.1, replaced by R25 / ADR-026).
//
// The ruling: SameSite=Lax session cookies, plus an `Origin` check and a `Sec-Fetch-Site` check on
// every mutating request. The per-request CSRF token the PRD asked for is dropped.
//
// - `Origin` is required. A browser always sends it on a cross-origin POST, and never lets a
//   page set it, so a missing or different value is refused. Non-browser clients must send it.
// - `Sec-Fetch-Site`, when the browser sends it, must be `same-origin`. `same-site` is a sibling
//   subdomain (a different origin) and is refused; `none` is a user-initiated navigation, which a
//   legitimate mutation never is.
// - A request with neither header is not covered by the ruling (OQ-60). The default taken here is
//   the stricter one: no `Origin` is refused, so a header-less client cannot mutate by omission.
//   Webhooks, cron and ingest do not go through this check; they authenticate with a signature or
//   a secret (OQ-60, still open).

export type OriginCheck =
  | { ok: true }
  | { ok: false; reason: "missing_origin" | "cross_origin" | "cross_site" };

const MUTATIONS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isMutation(method: string): boolean {
  return MUTATIONS.has(method.toUpperCase());
}

export function checkSameOrigin(request: Request, appOrigin: string): OriginCheck {
  const origin = request.headers.get("origin");
  if (origin === null) return { ok: false, reason: "missing_origin" };
  if (origin !== appOrigin) return { ok: false, reason: "cross_origin" };

  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return { ok: false, reason: "cross_site" };

  return { ok: true };
}

export function hasJsonContentType(request: Request): boolean {
  const type = request.headers.get("content-type") ?? "";
  return /^application\/json\s*(;|$)/i.test(type);
}
