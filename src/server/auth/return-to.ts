import { createHmac, timingSafeEqual } from "node:crypto";
import { RETURN_TO_TTL_MINUTES } from "@/config/constants";

// R24 (ADR-025): a sign-in return path is accepted only if it matches the allowlist **and**
// carries an HMAC made with a server secret. The frontend's allowlist stays as the second check.
//
// Token: `bp_ret_<payload>.<signature>`
//   payload   base64url of JSON { p: path, e: expiry in epoch seconds }
//   signature base64url of HMAC-SHA-256(secret, payload)
//
// The token travels as the Auth.js `callbackUrl`, so it must be safe in a URL path: base64url
// uses only A-Z a-z 0-9 - _, and the one dot separates payload from signature.
//
// OQ-61 is open: the payload, expiry and failure behaviour are not in the ruling. Defaults taken
// here, recorded in the PR and not a founder decision: sign the path and an expiry; a failure
// returns null so the caller lands on the default page, never an arbitrary URL.

export const RETURN_TO_PREFIX = "bp_ret_";

// The same sections the frontend allows (src/components/flows/auth/return-to.ts). This is the
// gate: `signReturnTo` refuses anything else, so a token can only ever name an allowed path.
// Frontend should import this list and delete its copy; see the PR.
export const RETURN_TO_SECTIONS = ["offers", "founder", "creator", "invite"] as const;

const MAX_PATH_LENGTH = 300;
const MAX_TOKEN_LENGTH = 1024;
const BASE = "http://return-to.invalid";

export type ReturnToDeps = { secret: string; now: () => Date };

// A relative path under one of the allowed sections, with no scheme, host, backslash or control
// character. The path is normalised, so `/offers/../api` is judged as `/api` and refused.
export function allowedReturnPath(value: string): string | null {
  if (typeof value !== "string" || value === "" || value.length > MAX_PATH_LENGTH) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  const section = url.pathname.split("/")[1] ?? "";
  if (!(RETURN_TO_SECTIONS as readonly string[]).includes(section)) return null;
  return `${url.pathname}${url.search}`;
}

export function signReturnTo(path: string, deps: ReturnToDeps): string {
  const allowed = allowedReturnPath(path);
  if (allowed === null) throw new Error("returnTo must be an allowed relative path");
  const payload = Buffer.from(
    JSON.stringify({
      p: allowed,
      e: Math.floor(deps.now().getTime() / 1000) + RETURN_TO_TTL_MINUTES * 60,
    }),
  ).toString("base64url");
  return `${RETURN_TO_PREFIX}${payload}.${signature(deps.secret, payload)}`;
}

// The signed path, or null for a malformed token, a bad signature or an expired one.
export function verifyReturnTo(token: string, deps: ReturnToDeps): string | null {
  if (typeof token !== "string" || token.length > MAX_TOKEN_LENGTH) return null;
  if (!token.startsWith(RETURN_TO_PREFIX)) return null;

  const body = token.slice(RETURN_TO_PREFIX.length);
  const dot = body.lastIndexOf(".");
  if (dot <= 0 || dot === body.length - 1) return null;
  const payload = body.slice(0, dot);
  const provided = body.slice(dot + 1);

  if (!equalInConstantTime(provided, signature(deps.secret, payload))) return null;

  const decoded = decodePayload(payload);
  if (decoded === null) return null;
  if (decoded.expiry <= Math.floor(deps.now().getTime() / 1000)) return null;
  return allowedReturnPath(decoded.path);
}

function signature(secret: string, payload: string): string {
  if (secret.length === 0) throw new Error("returnTo secret must not be empty");
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function equalInConstantTime(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function decodePayload(payload: string): { path: string; expiry: number } | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof value !== "object" || value === null) return null;
    const { p, e } = value as { p?: unknown; e?: unknown };
    if (typeof p !== "string" || typeof e !== "number" || !Number.isInteger(e)) return null;
    return { path: p, expiry: e };
  } catch {
    return null;
  }
}
