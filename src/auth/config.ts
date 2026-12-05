import type { NextAuthConfig } from "next-auth";
import type { Adapter } from "next-auth/adapters";
import Resend from "next-auth/providers/resend";
import {
  MAGIC_LINK_TTL_MINUTES,
  SESSION_MAX_AGE_DAYS,
  SESSION_REFRESH_HOURS,
} from "@/config/constants";
import { EnvError, readReturnToEnv, type AuthEnv } from "@/config/env";
import { RETURN_TO_PREFIX, verifyReturnTo } from "@/server/auth/return-to";

// REST base path for everything the PRD lists under /api/v1 (PRD 10.6.1, 10.6.2:
// "POST /auth/signin (Auth.js)"), so Auth.js lives at /api/v1/auth/*.
export const AUTH_BASE_PATH = "/api/v1/auth";

export const SESSION_COOKIE_NAME_HOST = "__Host-authjs.session-token";

type EnabledEnv = Extract<AuthEnv, { enabled: true }>;

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

// `user` is the row the adapter read from `users`, so it carries `status` and `deletedAt`
// for an existing account. A brand-new account has neither and may sign in.
export function isAccountAllowedToSignIn(user: object): boolean {
  const { status, deletedAt } = user as { status?: string | null; deletedAt?: Date | string | null };
  if (status === "suspended") return false;
  if (deletedAt !== null && deletedAt !== undefined) return false;
  return true;
}

// R24 (ADR-025): the callback URL may be a signed return path. Auth.js hands it to the redirect
// callback either raw (at sign-in time) or resolved to an absolute same-origin URL (at callback
// time), so accept both shapes.
function returnToTokenIn(url: string): string | null {
  if (url.startsWith(RETURN_TO_PREFIX)) return url;
  try {
    const name = new URL(url).pathname.replace(/^\//, "");
    return name.startsWith(RETURN_TO_PREFIX) ? name : null;
  } catch {
    return null;
  }
}

// The verified path, or null. A failure falls back to the default landing page, never to an
// arbitrary URL. A missing secret is a misconfiguration and is logged by variable name only.
function verifiedReturnPath(token: string): string | null {
  try {
    return verifyReturnTo(token, { secret: readReturnToEnv().secret, now: () => new Date() });
  } catch (error) {
    if (error instanceof EnvError) {
      console.error(JSON.stringify({ event: "auth.return_to_misconfigured", variables: error.variables }));
      return null;
    }
    const { name, code } = (error ?? {}) as { name?: string; code?: string };
    console.error(JSON.stringify({ event: "auth.return_to_error", name, code }));
    return null;
  }
}

// Pure: builds the Auth.js config from validated settings and an adapter. No I/O.
export function buildAuthConfig(env: EnabledEnv, adapter: Adapter): NextAuthConfig {
  const secure = env.appOrigin.startsWith("https://");

  return {
    adapter,
    secret: env.secret,
    basePath: AUTH_BASE_PATH,
    useSecureCookies: secure,
    // Database sessions, 30 days rolling (PRD 10.10, F-01). Sign-out deletes the row.
    session: {
      strategy: "database",
      maxAge: SESSION_MAX_AGE_DAYS * SECONDS_PER_DAY,
      updateAge: SESSION_REFRESH_HOURS * SECONDS_PER_HOUR,
    },
    providers: [
      // Magic link: single use (Auth.js deletes the token when used), a hash stored at rest,
      // valid for C-24 minutes.
      Resend({
        apiKey: env.resendKey,
        from: env.emailFrom,
        maxAge: MAGIC_LINK_TTL_MINUTES * SECONDS_PER_MINUTE,
      }),
    ],
    // `__Host-` where possible (PRD 10.10): it needs HTTPS, Path=/ and no Domain. Over plain
    // http (local development) the Auth.js default name is kept.
    ...(secure
      ? {
          cookies: {
            sessionToken: {
              name: SESSION_COOKIE_NAME_HOST,
              options: { httpOnly: true, sameSite: "lax" as const, path: "/", secure: true },
            },
          },
        }
      : {}),
    callbacks: {
      // Auth.js knows nothing about users.status or users.deleted_at. Without this check a
      // suspended or deleted account could still sign in with a fresh magic link.
      signIn({ user }) {
        return isAccountAllowedToSignIn(user);
      },
      // R24 (ADR-025): a signed return path is verified before use. Anything else keeps Auth.js's
      // own default, so an unsigned path behaves exactly as before.
      redirect({ url, baseUrl }) {
        const token = returnToTokenIn(url);
        if (token !== null) {
          const path = verifiedReturnPath(token);
          return path === null ? baseUrl : new URL(path, baseUrl).toString();
        }
        if (url.startsWith("/")) return `${baseUrl}${url}`;
        try {
          return new URL(url).origin === new URL(baseUrl).origin ? url : baseUrl;
        } catch {
          return baseUrl;
        }
      },
      session({ session, user }) {
        if (!isAccountAllowedToSignIn(user)) throw new Error("Account session is no longer allowed.");
        session.user.id = user.id;
        return session;
      },
    },
  };
}
