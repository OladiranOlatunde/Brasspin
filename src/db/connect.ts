import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { DB_POOL_CONNECTION_TIMEOUT_MS, DB_POOL_IDLE_TIMEOUT_MS, DB_POOL_MAX, DB_STATEMENT_TIMEOUT_MS } from "@/config/constants";
import * as schema from "@/db/schema";

// The connection code, with no "server-only" import so that src/middleware.ts (Node runtime, ADR-041) can use it.
// Application code imports it through src/db/client.ts.
//
// Lazy: nothing connects at import time, so builds and tests need no DATABASE_URL. TLS comes from the connection
// string (sslmode), as the provider documents. The URL is never logged.
export type Database = ReturnType<typeof createDatabase>;

export class MissingDatabaseUrlError extends Error {
  constructor() {
    super("DATABASE_URL is not set. Set it to the Postgres connection string.");
    this.name = "MissingDatabaseUrlError";
  }
}

export function createPool(databaseUrl: string | undefined): Pool {
  if (!databaseUrl) throw new MissingDatabaseUrlError();
  const pool = new Pool({
    connectionString: databaseUrl,
    max: DB_POOL_MAX,
    idleTimeoutMillis: DB_POOL_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: DB_POOL_CONNECTION_TIMEOUT_MS,
    statement_timeout: DB_STATEMENT_TIMEOUT_MS,
  });
  // An idle client can fail (the server restarts). Without a listener Node would exit on the unhandled event.
  // Name and code only: a database error message can carry values.
  pool.on("error", (error: Error & { code?: string }) => {
    console.error(JSON.stringify({ event: "db.pool.error", name: error.name, code: error.code }));
  });
  return pool;
}

export function createDatabase(databaseUrl: string | undefined) {
  return drizzle(createPool(databaseUrl), { schema });
}

let cached: { url: string; db: Database } | undefined;

// One pool per URL for the life of the process.
export function getDatabase(databaseUrl: string | undefined): Database {
  if (!databaseUrl) throw new MissingDatabaseUrlError();
  if (!cached || cached.url !== databaseUrl) {
    void cached?.db.$client.end();
    cached = { url: databaseUrl, db: createDatabase(databaseUrl) };
  }
  return cached.db;
}
