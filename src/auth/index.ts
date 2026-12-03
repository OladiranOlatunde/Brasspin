import "server-only";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import NextAuth from "next-auth";
import { buildAuthConfig } from "@/auth/config";
import { guardAuthRoute } from "@/auth/guard";
import { readAuthEnv } from "@/config/env";
import { getDatabase } from "@/db/client";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";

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

export const handlers = {
  GET: guardAuthRoute(nextAuth.handlers.GET),
  POST: guardAuthRoute(nextAuth.handlers.POST),
};

// The current session, or null when auth is disabled or nobody is signed in.
export async function getSession() {
  if (!readAuthEnv().enabled) return null;
  const session = await nextAuth.auth();
  return session?.user?.id ? session : null;
}

export const signOut = nextAuth.signOut;
