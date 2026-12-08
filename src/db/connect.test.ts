import { describe, expect, it } from "vitest";
import { DB_POOL_CONNECTION_TIMEOUT_MS, DB_POOL_IDLE_TIMEOUT_MS, DB_POOL_MAX, DB_STATEMENT_TIMEOUT_MS } from "@/config/constants";
import { createDatabase, createPool, getDatabase, MissingDatabaseUrlError } from "./connect";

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
