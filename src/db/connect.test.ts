import { describe, expect, it } from "vitest";
import {
  DB_POOL_CONNECTION_TIMEOUT_MS,
  DB_POOL_IDLE_TIMEOUT_MS,
  DB_POOL_MAX,
  DB_STATEMENT_TIMEOUT_MS,
  DB_SYSTEM_POOL_MAX,
} from "@/config/constants";
import { createDatabase, createPool, getDatabase, getSystemDatabase, MissingDatabaseUrlError, MissingSystemDatabaseUrlError } from "./connect";

// No database is contacted: a pg Pool connects on first query, so these run everywhere.
const URL_A = "postgres://user:s3cret-value@localhost:5432/one";
const URL_B = "postgres://user:s3cret-value@localhost:5432/two";

describe("the database pool (ADR-041)", () => {
  it("fails with a clear message, and no URL, when DATABASE_URL is missing", () => {
    for (const missing of [undefined, ""]) {
      expect(() => createDatabase(missing)).toThrow(MissingDatabaseUrlError);
      expect(() => getDatabase(missing)).toThrow("DATABASE_URL is not set");
    }
  });

  it("sets size and timeouts from the named constants, and the statement timeout as a connection option", async () => {
    const pool = createPool(URL_A);
    try {
      expect(pool.options).toMatchObject({
        max: DB_POOL_MAX,
        idleTimeoutMillis: DB_POOL_IDLE_TIMEOUT_MS,
        connectionTimeoutMillis: DB_POOL_CONNECTION_TIMEOUT_MS,
        statement_timeout: DB_STATEMENT_TIMEOUT_MS,
      });
    } finally {
      await pool.end();
    }
  });

  it("builds one pool per URL and reuses it", async () => {
    const first = getDatabase(URL_A);
    expect(getDatabase(URL_A)).toBe(first);
    const second = getDatabase(URL_B);
    expect(second).not.toBe(first);
    await second.$client.end();
  });

  it("never puts the connection string in an error it raises", () => {
    try {
      createDatabase(undefined);
    } catch (error) {
      expect(String(error)).not.toContain("s3cret-value");
    }
  });
});

describe("the system pool (ADR-042 section 3.2)", () => {
  const SYSTEM_URL = "postgres://bp_system:s3cret-system@localhost:5432/one";

  it("has no fallback: a missing DATABASE_SYSTEM_URL fails with a clear message and no URL", () => {
    for (const missing of [undefined, ""]) {
      expect(() => getSystemDatabase(missing)).toThrow(MissingSystemDatabaseUrlError);
      expect(() => getSystemDatabase(missing)).toThrow("DATABASE_SYSTEM_URL is not set");
    }
  });

  it("is a small pool, set from its own constant and smaller than the user pool", async () => {
    expect(DB_SYSTEM_POOL_MAX).toBeLessThan(DB_POOL_MAX);
    const db = getSystemDatabase(SYSTEM_URL);
    try {
      expect(db.$client.options).toMatchObject({ max: DB_SYSTEM_POOL_MAX, statement_timeout: DB_STATEMENT_TIMEOUT_MS });
    } finally {
      await db.$client.end();
    }
  });

  it("is cached apart from the user pool: neither call replaces or reuses the other", async () => {
    // Neither pool has connected (a pg Pool connects on first query), so nothing needs closing; only identity is checked.
    const user = getDatabase(URL_B);
    const system = getSystemDatabase(SYSTEM_URL);
    expect(system).not.toBe(user);
    expect(getDatabase(URL_B)).toBe(user);
    expect(getSystemDatabase(SYSTEM_URL)).toBe(system);
  });

  it("never puts the connection string in an error it raises", () => {
    try {
      getSystemDatabase(undefined);
    } catch (error) {
      expect(String(error)).not.toContain("s3cret-system");
    }
  });
});
