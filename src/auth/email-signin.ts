import { AUTH_BASE_PATH } from "@/auth/config";

// Asks Auth.js to email a sign-in link, from the server, the way the browser form does: read a CSRF
// token, then POST the address to the email provider. Going through Auth.js's own handlers means the
// adapter stores the one-time token, the provider sends the mail, the suspended-account check runs and
// the sign-in rate limit per address applies. Nothing here makes a token or a link.
//
// The requests are built here against the configured app origin, so the link in the email can never
// take its host from a header of the incoming request.

export type AuthRouteHandlers = {
  GET: (request: never) => Response | Promise<Response>;
  POST: (request: never) => Response | Promise<Response>;
};

export class SignInLinkError extends Error {
  constructor(readonly code: string) {
    super("The sign-in link was not sent.");
    this.name = "SignInLinkError";
  }
}

const SET_COOKIE_ATTRIBUTES = /;.*$/;

function cookieHeader(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.replace(SET_COOKIE_ATTRIBUTES, ""))
    .join("; ");
}

export async function requestEmailSignIn(
  handlers: AuthRouteHandlers,
  input: { appOrigin: string; email: string; callbackUrl: string },
): Promise<void> {
  const csrfResponse = await handlers.GET(new Request(`${input.appOrigin}${AUTH_BASE_PATH}/csrf`) as never);
  const csrf = (await csrfResponse.json().catch(() => null)) as { csrfToken?: unknown } | null;
  if (!csrfResponse.ok || typeof csrf?.csrfToken !== "string") throw new SignInLinkError("csrf_unavailable");

  const response = await handlers.POST(
    new Request(`${input.appOrigin}${AUTH_BASE_PATH}/signin/resend`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: input.appOrigin,
        cookie: cookieHeader(csrfResponse),
        // Ask for the redirect target as JSON instead of following it.
        "x-auth-return-redirect": "1",
      },
      body: new URLSearchParams({ email: input.email, csrfToken: csrf.csrfToken, callbackUrl: input.callbackUrl }),
    }) as never,
  );
  if (!response.ok) throw new SignInLinkError(`status_${response.status}`);
  const result = (await response.json().catch(() => null)) as { url?: unknown } | null;
  // Auth.js reports a failure (provider error, refused account) as a redirect to its error page.
  if (typeof result?.url !== "string" || new URL(result.url, input.appOrigin).searchParams.has("error")) {
    throw new SignInLinkError("provider_refused");
  }
}
