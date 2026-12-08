import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  RETURN_TO_PREFIX,
  allowedReturnPath,
  signReturnTo,
  verifyReturnTo,
} from "@/server/auth/return-to";

const SECRET = "s".repeat(40);
const NOW = new Date("2026-12-04T10:00:00.000Z");
const deps = (now = NOW, secret = SECRET) => ({ secret, now: () => now });

// Re-signs an arbitrary payload, to prove the verifier still applies the allowlist even when the
// signature is valid (defence in depth behind `signReturnTo`).
const forge = (payload: object) => {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", SECRET).update(encoded).digest("base64url");
  return `${RETURN_TO_PREFIX}${encoded}.${signature}`;
};

describe("allowedReturnPath", () => {
  it.each([
    ["/offers/northwind-notes-launch-video/apply", "/offers/northwind-notes-launch-video/apply"],
    ["/offers", "/offers"],
    ["/founder/offers/new", "/founder/offers/new"],
    ["/creator/deals?tab=active", "/creator/deals?tab=active"],
    // The sign-in link for an invite lands back on the invite page (ruling 14).
    ["/invite/" + "A".repeat(43), "/invite/" + "A".repeat(43)],
  ])("keeps %s", (input, expected) => {
    expect(allowedReturnPath(input)).toBe(expected);
  });

  it.each([
    ["an absolute URL", "https://evil.example/offers"],
    ["a protocol-relative URL", "//evil.example/offers"],
    ["a backslash trick", "/\\evil.example"],
    ["a javascript URL", "javascript:alert(1)"],
    ["a path outside the allowed sections", "/api/v1/auth/signout"],
    ["the sign-in page itself", "/sign-in"],
    ["a control character", "/offers/\n"],
    ["a path that escapes the section", "/offers/../api/v1/offers"],
    ["a path that escapes the invite section", "/invite/../api/v1/auth/signout"],
    ["an empty string", ""],
    ["a very long string", `/offers/${"a".repeat(400)}`],
  ])("drops %s", (_name, input) => {
    expect(allowedReturnPath(input)).toBeNull();
  });
});

describe("signReturnTo and verifyReturnTo", () => {
  it("round-trips an allowed path", () => {
    const token = signReturnTo("/offers/northwind-notes-launch-video/apply", deps());
    expect(token.startsWith(RETURN_TO_PREFIX)).toBe(true);
    expect(verifyReturnTo(token, deps())).toBe("/offers/northwind-notes-launch-video/apply");
  });

  it("keeps a query string", () => {
    const token = signReturnTo("/creator/deals?tab=active", deps());
    expect(verifyReturnTo(token, deps())).toBe("/creator/deals?tab=active");
  });

  it("refuses to sign a path outside the allowlist", () => {
    expect(() => signReturnTo("/api/v1/auth/signout", deps())).toThrow();
    expect(() => signReturnTo("https://evil.example/offers", deps())).toThrow();
    expect(() => signReturnTo("/offers/../api", deps())).toThrow();
  });

  it("rejects a token signed with a different secret", () => {
    const token = signReturnTo("/offers", deps());
    expect(verifyReturnTo(token, deps(NOW, "t".repeat(40)))).toBeNull();
  });

  it("rejects a tampered payload", () => {
    const token = signReturnTo("/offers", deps());
    const [prefix, rest] = [token.slice(0, RETURN_TO_PREFIX.length), token.slice(RETURN_TO_PREFIX.length)];
    const dot = rest.lastIndexOf(".");
    const forgedPayload = Buffer.from(JSON.stringify({ p: "/api/v1/auth/signout", e: 9_999_999_999 })).toString("base64url");
    expect(verifyReturnTo(`${prefix}${forgedPayload}${rest.slice(dot)}`, deps())).toBeNull();
  });

  it("rejects a token after its expiry", () => {
    const token = signReturnTo("/offers", deps());
    const after = new Date(NOW.getTime() + 61 * 60 * 1000);
    expect(verifyReturnTo(token, deps(after))).toBeNull();
  });

  it("accepts a token just before its expiry", () => {
    const token = signReturnTo("/offers", deps());
    const before = new Date(NOW.getTime() + 59 * 60 * 1000);
    expect(verifyReturnTo(token, deps(before))).toBe("/offers");
  });

  it("still applies the allowlist when a valid signature names a disallowed path", () => {
    const token = forge({ p: "/api/v1/auth/signout", e: 9_999_999_999 });
    expect(verifyReturnTo(token, deps())).toBeNull();
  });

  it.each([
    ["an empty string", ""],
    ["no prefix", "offers"],
    ["no dot", `${RETURN_TO_PREFIX}abc`],
    ["an empty signature", `${RETURN_TO_PREFIX}abc.`],
    ["an empty payload", `${RETURN_TO_PREFIX}.abc`],
    ["a very long token", `${RETURN_TO_PREFIX}${"a".repeat(2000)}`],
  ])("rejects %s", (_name, token) => {
    expect(verifyReturnTo(token, deps())).toBeNull();
  });

  it("rejects a payload that is not the expected JSON", () => {
    const payload = Buffer.from("not json").toString("base64url");
    const signature = createHmac("sha256", SECRET).update(payload).digest("base64url");
    expect(verifyReturnTo(`${RETURN_TO_PREFIX}${payload}.${signature}`, deps())).toBeNull();
  });
});
