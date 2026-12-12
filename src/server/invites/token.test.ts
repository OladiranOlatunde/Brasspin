import { describe, expect, it } from "vitest";
import { hashInviteToken, looksLikeInviteToken, newInviteToken, openSealedInviteToken, sealInviteToken } from "./token";

const SECRET = "s".repeat(40);

describe("invite token", () => {
  it("is 256 bits: 43 base64url characters, no padding, and distinct each time", () => {
    const token = newInviteToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(looksLikeInviteToken(token)).toBe(true);
    expect(newInviteToken()).not.toBe(token);
  });

  it("does not accept the old 22-character shape", () => {
    expect(looksLikeInviteToken("a".repeat(22))).toBe(false);
  });

  it("is stored as a SHA-256 hex digest", () => {
    expect(hashInviteToken(newInviteToken())).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("sealed token for the outbox", () => {
  it("round-trips, and the sealed form does not contain the token", () => {
    const token = newInviteToken();
    const sealed = sealInviteToken(SECRET, token);
    expect(sealed).not.toContain(token);
    expect(openSealedInviteToken(SECRET, sealed)).toBe(token);
  });

  it("uses a fresh nonce each time", () => {
    const token = newInviteToken();
    expect(sealInviteToken(SECRET, token)).not.toBe(sealInviteToken(SECRET, token));
  });

  it("does not open under another secret, after an edit, or when blanked", () => {
    const token = newInviteToken();
    const sealed = sealInviteToken(SECRET, token);
    expect(openSealedInviteToken("t".repeat(40), sealed)).toBeNull();
    const parts = sealed.split(".");
    // Flip a ciphertext byte so tampering is guaranteed, regardless of random output.
    const body = Buffer.from(parts[3] as string, "base64url");
    body[0] = (body[0] as number) ^ 1;
    parts[3] = body.toString("base64url");
    expect(openSealedInviteToken(SECRET, parts.join("."))).toBeNull();
    expect(openSealedInviteToken(SECRET, undefined)).toBeNull();
    expect(openSealedInviteToken(SECRET, "")).toBeNull();
  });

  it("does not open a string that decodes to the same bytes but is not the canonical encoding (unused base64url bits)", () => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const token = newInviteToken();
    const sealed = sealInviteToken(SECRET, token);
    // The IV is 16 characters with no spare bits; the tag (22) and the body (58) end in 4 unused bits.
    for (const index of [2, 3]) {
      const parts = sealed.split(".");
      const part = parts[index] as string;
      // The neighbour that differs only in the lowest bit: a different string, the same bytes.
      const twin = part.slice(0, -1) + alphabet[alphabet.indexOf(part.slice(-1)) ^ 1];
      expect(twin).not.toBe(part);
      expect(Buffer.from(twin, "base64url").equals(Buffer.from(part, "base64url"))).toBe(true);
      parts[index] = twin;
      expect(openSealedInviteToken(SECRET, parts.join("."))).toBeNull();
    }
    expect(openSealedInviteToken(SECRET, sealed)).toBe(token);
  });
});
