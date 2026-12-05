import { describe, expect, it } from "vitest";
import { counterKey } from "@/server/rate-limit/key";

const SECRET = "s".repeat(32);

describe("counterKey", () => {
  it("is deterministic for the same secret, scope and value", () => {
    expect(counterKey(SECRET, "signin_email", "a@b.co")).toBe(counterKey(SECRET, "signin_email", "a@b.co"));
  });

  it("differs by secret, by scope and by value", () => {
    const base = counterKey(SECRET, "signin_email", "a@b.co");
    expect(counterKey("t".repeat(32), "signin_email", "a@b.co")).not.toBe(base);
    expect(counterKey(SECRET, "signin_ip", "a@b.co")).not.toBe(base);
    expect(counterKey(SECRET, "signin_email", "c@d.co")).not.toBe(base);
  });

  it("does not contain the value it hashes", () => {
    const key = counterKey(SECRET, "signin_email", "someone@example.com");
    expect(key).not.toContain("someone");
    expect(key).not.toContain("example");
  });

  it("is 43 base64url characters, which fits the text column", () => {
    expect(counterKey(SECRET, "signin_ip", "203.0.113.7")).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("refuses an empty secret instead of hashing with no key", () => {
    expect(() => counterKey("", "signin_email", "a@b.co")).toThrow();
  });
});
