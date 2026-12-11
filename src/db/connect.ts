import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  DB_POOL_CONNECTION_TIMEOUT_MS,
  DB_POOL_IDLE_TIMEOUT_MS,
  DB_POOL_MAX,
  DB_STATEMENT_TIMEOUT_MS,
  DB_SYSTEM_POOL_MAX,
} from "@/config/constants";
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

// The system path has no fallback: if DATABASE_SYSTEM_URL is missing there is no second login to use, and silently
// reusing DATABASE_URL would put system work on the user role (ADR-042 section 3.2).
export class MissingSystemDatabaseUrlError extends Error {
  constructor() {
    super("DATABASE_SYSTEM_URL is not set. Set it to the Postgres connection string of the bp_system login.");
    this.name = "MissingSystemDatabaseUrlError";
  }
}

export function createPool(databaseUrl: string | undefined, max: number = DB_POOL_MAX): Pool {
  if (!databaseUrl) throw new MissingDatabaseUrlError();
  const pool = new Pool({
    connectionString: databaseUrl,
    max,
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

let cachedSystem: { url: string; db: Database } | undefined;

// The system handle (ADR-042 section 3.2): a different login (bp_system), a different pool, and a small one
// (DB_SYSTEM_POOL_MAX). Pass it only to withSystem (src/db/system.ts), which refuses any other role. One pool per URL
// for the life of the process, separate from the user pool.
export function getSystemDatabase(systemDatabaseUrl: string | undefined): Database {
  if (!systemDatabaseUrl) throw new MissingSystemDatabaseUrlError();
  if (!cachedSystem || cachedSystem.url !== systemDatabaseUrl) {
    void cachedSystem?.db.$client.end();
    cachedSystem = { url: systemDatabaseUrl, db: drizzle(createPool(systemDatabaseUrl, DB_SYSTEM_POOL_MAX), { schema }) };
  }
  return cachedSystem.db;
}
