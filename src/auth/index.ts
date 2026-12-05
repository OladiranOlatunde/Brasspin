import "server-only";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { buildAuthConfig } from "@/auth/config";
import { guardAuthRoute } from "@/auth/guard";
import { enforceSignInLimit, isSignInPost } from "@/auth/signin-rate-limit";
import { EnvError, readAuthEnv, readRateLimitEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";
import { errorResponse, newRequestId } from "@/server/http/error-response";
import { createRateLimitStore } from "@/server/rate-limit/repository.drizzle";

// Nothing runs at import time. The config function below runs only when a request reaches
// Auth.js, and the route guard stops disabled or misconfigured requests before that.
const nextAuth = NextAuth(() => {
  const env = readAuthEnv();
  if (!env.enabled) throw new Error("Auth is disabled.");
  // The adapter's types require an `image` column on `users`. The PRD defines none and we do
  // not invent columns (AGENTS.md 19), so the schema is cast here. The adapter only selects
  // and inserts the columns the table has; this was checked against a real Postgres engine.
  const tables = {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  } as never;
  const adapter = DrizzleAdapter(getDatabase(env.databaseUrl), tables);
  return buildAuthConfig(env, adapter);
});

// Sign-in is rate-limited before Auth.js sends mail (PRD 11.3, ADR-016). A failure to check
// fails closed with 500: this is a security control, so it is never skipped. Other Auth.js
// POSTs (sign-out, callbacks) do not read the limiter's environment at all.
const postWithSignInLimit = guardAuthRoute(async (request: NextRequest) => {
  if (!isSignInPost(request)) return nextAuth.handlers.POST(request);

  const requestId = newRequestId();
  try {
    const rateLimit = readRateLimitEnv();
    const refused = await enforceSignInLimit(request, {
      store: createRateLimitStore(getDatabase(rateLimit.databaseUrl)),
      secret: rateLimit.secret,
    });
    if (refused) return refused;
  } catch (error) {
    if (error instanceof EnvError) {
      console.error(JSON.stringify({ event: "auth.rate_limit_misconfigured", variables: error.variables }));
      return errorResponse({
        code: "internal_error",
        message: "Sign-in is not configured correctly.",
        requestId,
      });
    }
    const { name, code } = (error ?? {}) as { name?: string; code?: string };
    console.error(JSON.stringify({ event: "auth.rate_limit_error", request_id: requestId, name, code }));
    return errorResponse({
      code: "internal_error",
      message: "Sign-in is temporarily unavailable.",
      requestId,
    });
  }
  return nextAuth.handlers.POST(request);
});

export const handlers = {
  GET: guardAuthRoute(nextAuth.handlers.GET),
  POST: postWithSignInLimit,
};

// The current session, or null when auth is disabled or nobody is signed in.
export async function getSession() {
  if (!readAuthEnv().enabled) return null;
  const session = await nextAuth.auth();
  return session?.user?.id ? session : null;
}

export const signOut = nextAuth.signOut;
