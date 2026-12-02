import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/db/schema";

// Lazy: nothing connects at import time, so builds and tests need no DATABASE_URL.
// neon-http runs one statement per request. Interactive transactions (state change plus
// audit row in one transaction, PRD 10.5) need the pooled driver; switch when the first
// service needs it. Auth.js's adapter does not need transactions.
export type Database = ReturnType<typeof createDatabase>;

export function createDatabase(databaseUrl: string) {
  return drizzle(neon(databaseUrl), { schema });
}

let cached: { url: string; db: Database } | undefined;

export function getDatabase(databaseUrl: string): Database {
  if (!cached || cached.url !== databaseUrl) {
    cached = { url: databaseUrl, db: createDatabase(databaseUrl) };
  }
  return cached.db;
}
