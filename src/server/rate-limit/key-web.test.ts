import { describe, expect, it } from "vitest";
import { counterKey } from "@/server/rate-limit/key";
import { counterKeyWeb } from "@/server/rate-limit/key-web";

describe("counterKeyWeb", () => {
  it("gives the same key as counterKey for the same input", async () => {
    for (const [secret, scope, value] of [
      ["s3cret-value", "public_page_ip", "203.0.113.7"],
      ["another secret", "signin_email", "Ünï@example.com"],
      ["k", "api_ip", "2001:db8::1"],
    ] as const) {
      expect(await counterKeyWeb(secret, scope, value)).toBe(counterKey(secret, scope, value));
    }
  });

  it("is 43 base64url characters", async () => {
    expect(await counterKeyWeb("secret", "a", "b")).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("refuses an empty secret", async () => {
    await expect(counterKeyWeb("", "a", "b")).rejects.toThrow();
  });
});
