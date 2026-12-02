import type { NextAuthConfig } from "next-auth";
import type { Adapter } from "next-auth/adapters";
import Resend from "next-auth/providers/resend";
import {
  MAGIC_LINK_TTL_MINUTES,
  SESSION_MAX_AGE_DAYS,
  SESSION_REFRESH_HOURS,
} from "@/config/constants";
import type { AuthEnv } from "@/config/env";

// REST base path for everything the PRD lists under /api/v1 (PRD 10.6.1, 10.6.2:
// "POST /auth/signin (Auth.js)"), so Auth.js lives at /api/v1/auth/*.
export const AUTH_BASE_PATH = "/api/v1/auth";

export const SESSION_COOKIE_NAME_HOST = "__Host-authjs.session-token";

type EnabledEnv = Extract<AuthEnv, { enabled: true }>;

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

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
      session({ session, user }) {
        session.user.id = user.id;
        return session;
      },
    },
  };
}
