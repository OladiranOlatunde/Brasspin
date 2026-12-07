import type { AuthCopyKey } from "@/components/copy/auth";

// UX-only rules. The server and Auth.js check the address again (AGENTS.md section 4.4).
export const AUTH_LIMITS = {
  RESEND_COOLDOWN_SECONDS: 30, // FES-001 section 14.3, auth.sent.resend
  EMAIL_MAX_LENGTH: 254,
} as const;

export type SignInIntent = "apply" | "post" | "generic";

export function parseIntent(value: string | string[] | undefined): SignInIntent {
  return value === "apply" || value === "post" ? value : "generic";
}

export function titleKey(intent: SignInIntent): AuthCopyKey {
  return `auth.title.${intent}`;
}

// Where the link lands when no valid returnTo came with the request. The role question and the
// quick profile (FES-001 14.4, 14.5) are not built yet, so these go straight to existing screens.
// With the board off, /offers is a 404, so a creator lands on their deals instead.
export function defaultDestination(intent: SignInIntent, boardOpen: boolean): string {
  if (intent === "post") return "/founder/offers/new";
  return boardOpen ? "/offers" : "/creator/deals";
}

export function normaliseEmail(value: string): string {
  return value.trim();
}

export function isPlausibleEmail(value: string): boolean {
  const email = normaliseEmail(value);
  if (email.length === 0 || email.length > AUTH_LIMITS.EMAIL_MAX_LENGTH) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Auth.js sends `?error=Verification` for an expired or used token and cannot tell them apart.
export function errorKeyFromParam(value: string | string[] | undefined): AuthCopyKey | null {
  if (value === "expired" || value === "Verification") return "auth.err.expired";
  if (value === "used") return "auth.err.used";
  return null;
}

export type SendOutcome = "sent" | "rate" | "error";

// Auth.js answers a POST that carries `X-Auth-Return-Redirect` with `{ url }`. A successful send
// points at `/verify-request`; a failure points at a page with `?error=`.
export function outcomeOfSignIn(status: number, body: unknown): SendOutcome {
  if (status === 429) return "rate";
  if (status < 200 || status >= 300) return "error";
  const url = typeof body === "object" && body !== null ? (body as { url?: unknown }).url : undefined;
  if (typeof url !== "string") return "error";
  try {
    const target = new URL(url, "http://auth.invalid");
    if (target.searchParams.has("error")) return "error";
    return target.pathname.endsWith("/verify-request") ? "sent" : "error";
  } catch {
    return "error";
  }
}

export function secondsLeft(readyAtMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((readyAtMs - nowMs) / 1000));
}
