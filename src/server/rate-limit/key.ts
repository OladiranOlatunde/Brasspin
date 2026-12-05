import { createHmac } from "node:crypto";

// The counter key (ADR-016): HMAC-SHA-256 of `scope:value` under a server secret. A counter row
// therefore never holds a raw email or address, and two scopes cannot collide. The result is
// base64url, 43 characters, which fits the `text` key column.
//
// The secret is a key, not a salt: without it an attacker with a database dump cannot test
// whether a guessed email is present.
export function counterKey(secret: string, scope: string, value: string): string {
  if (secret.length === 0) throw new Error("rate-limit secret must not be empty");
  return createHmac("sha256", secret).update(`${scope}:${value}`).digest("base64url");
}
