import { outcomeOfSignIn, type SendOutcome } from "./auth-logic";

export const AUTH_PATHS = {
  csrf: "/api/v1/auth/csrf",
  signIn: "/api/v1/auth/signin/resend",
} as const;

export type RequestLinkResult = SendOutcome | "network";

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// Asks Auth.js (backend/auth, behind AUTH_ENABLED) to email a sign-in link. Same origin, no secrets:
// the CSRF token is the double-submit token Auth.js issues for exactly this call.
export async function requestSignInLink(
  email: string,
  callbackUrl: string,
  send: Fetch = (input, init) => fetch(input, init),
): Promise<RequestLinkResult> {
  try {
    const csrf = await send(AUTH_PATHS.csrf, { credentials: "same-origin" });
    const csrfBody = await readJson(csrf);
    const csrfToken =
      typeof csrfBody === "object" && csrfBody !== null ? (csrfBody as { csrfToken?: unknown }).csrfToken : undefined;
    if (!csrf.ok || typeof csrfToken !== "string") return csrf.status === 429 ? "rate" : "error";

    const response = await send(AUTH_PATHS.signIn, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Auth-Return-Redirect": "1",
      },
      body: new URLSearchParams({ email, csrfToken, callbackUrl }),
    });
    return outcomeOfSignIn(response.status, await readJson(response));
  } catch {
    return "network";
  }
}
