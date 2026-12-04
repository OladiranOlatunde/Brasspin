// Same-origin check for state-changing requests (PRD 10.6.1). Cookies are SameSite=Lax and
// every state-changing endpoint takes JSON, so a cross-site page cannot forge a request;
// this check is the second layer. A browser always sends `Origin` on a cross-origin POST,
// so a missing or different Origin is refused. Non-browser clients must send
// `Origin: <APP_ORIGIN>`.
//
// The PRD also asks for the Auth.js CSRF token on these requests. That is not implemented
// here (see the PR description): Auth.js only checks its token on its own endpoints.

export type OriginCheck = { ok: true } | { ok: false; reason: "missing_origin" | "cross_origin" };

export function checkSameOrigin(request: Request, appOrigin: string): OriginCheck {
  const origin = request.headers.get("origin");
  if (origin === null) return { ok: false, reason: "missing_origin" };
  if (origin !== appOrigin) return { ok: false, reason: "cross_origin" };
  return { ok: true };
}

export function hasJsonContentType(request: Request): boolean {
  const type = request.headers.get("content-type") ?? "";
  return /^application\/json\s*(;|$)/i.test(type);
}
