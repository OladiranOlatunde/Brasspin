import { describe, expect, it } from "vitest";
import { generateSiteSecret, openSiteSecret, sealSiteSecret } from "@/server/ingest/secret-box";

const KEY = "k".repeat(40);

describe("site secret box (AES-256-GCM)", () => {
  it("round-trips a secret and never stores it in the clear", () => {
    const secret = generateSiteSecret();
    const sealed = sealSiteSecret(KEY, secret);
    expect(sealed.includes(Buffer.from(secret))).toBe(false);
    expect(openSiteSecret(KEY, sealed)).toBe(secret);
  });

  it("uses a fresh IV, so the same secret seals to different bytes", () => {
    expect(sealSiteSecret(KEY, "x").equals(sealSiteSecret(KEY, "x"))).toBe(false);
  });

  it("returns null for the wrong key, an edited byte, a short value and an unknown version", () => {
    const sealed = sealSiteSecret(KEY, "secret-value");
    expect(openSiteSecret("j".repeat(40), sealed)).toBeNull();
    const edited = Buffer.from(sealed);
    edited[edited.length - 1] = (edited[edited.length - 1] ?? 0) ^ 1;
    expect(openSiteSecret(KEY, edited)).toBeNull();
    expect(openSiteSecret(KEY, sealed.subarray(0, 10))).toBeNull();
    const other = Buffer.from(sealed);
    other[0] = 9;
    expect(openSiteSecret(KEY, other)).toBeNull();
  });

  it("generates 256-bit secrets that differ each time", () => {
    const a = generateSiteSecret();
    expect(a).toMatch(/^bp_sk_[A-Za-z0-9_-]{43}$/);
    expect(generateSiteSecret()).not.toBe(a);
  });
});
