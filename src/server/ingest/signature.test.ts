import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { digestMatches, parseSignatureHeader, signBody, verifySignature, withinClockSkew } from "@/server/ingest/signature";

const SECRET = "s".repeat(40);
const body = new TextEncoder().encode('{"site":"bp_site_abcd1234"}');
const NOW = new Date("2026-12-08T12:00:00.000Z");
const unix = Math.floor(NOW.getTime() / 1000);

describe("X-BD-Signature", () => {
  it("signs t + '.' + rawBody with HMAC-SHA256 (PRD 10.6.3)", () => {
    const expected = createHmac("sha256", SECRET).update(`${unix}.`).update(body).digest();
    expect(signBody(SECRET, unix, body).equals(expected)).toBe(true);
  });

  it("parses t and v1, in any hex case, and nothing else", () => {
    const hex = "ab".repeat(32);
    expect(parseSignatureHeader(`t=${unix},v1=${hex}`)?.timestamp).toBe(unix);
    expect(parseSignatureHeader(`t=${unix},v1=${hex.toUpperCase()}`)?.digest.toString("hex")).toBe(hex);
    for (const bad of [null, "", `t=${unix}`, `v1=${hex}`, `t=${unix},v1=${hex.slice(2)}`, `t=-5,v1=${hex}`, `t=${unix},v1=${hex},v2=x`, `t=${unix} , v1=${hex}`, `v1=${hex},t=${unix}`]) {
      expect(parseSignatureHeader(bad), String(bad)).toBeNull();
    }
  });

  it("accepts a right signature and refuses a wrong secret, a tampered body and a different timestamp", () => {
    const parsed = { timestamp: unix, digest: signBody(SECRET, unix, body) };
    expect(verifySignature(SECRET, parsed, body)).toBe(true);
    expect(verifySignature("t".repeat(40), parsed, body)).toBe(false);
    expect(verifySignature(SECRET, parsed, new TextEncoder().encode('{"site":"bp_site_abcd1235"}'))).toBe(false);
    expect(verifySignature(SECRET, { ...parsed, timestamp: unix + 1 }, body)).toBe(false);
  });

  it("compares digests through a constant-time comparator, and only when the lengths match", () => {
    const compare = vi.fn(() => true);
    expect(digestMatches(Buffer.alloc(32), Buffer.alloc(32), compare)).toBe(true);
    expect(compare).toHaveBeenCalledTimes(1);
    expect(digestMatches(Buffer.alloc(32), Buffer.alloc(31), compare)).toBe(false);
    expect(compare).toHaveBeenCalledTimes(1);
  });

  it("uses crypto.timingSafeEqual by default and has no plain equality on a digest or signature", () => {
    const source = readFileSync("src/server/ingest/signature.ts", "utf8");
    expect(source).toMatch(/import \{[^}]*timingSafeEqual[^}]*\} from "node:crypto"/);
    expect(source).toMatch(/compare: \(a: Buffer, b: Buffer\) => boolean = timingSafeEqual/);
    expect(source).not.toMatch(/(digest|signature|expected|given)[A-Za-z]*\s*[!=]==/i);
    expect(source).not.toMatch(/\.toString\([^)]*\)\s*[!=]==/);
    expect(source).not.toMatch(/\.equals\(/);
  });

  it("allows exactly 300 seconds of clock skew in both directions", () => {
    expect(withinClockSkew(unix, NOW)).toBe(true);
    expect(withinClockSkew(unix - 300, NOW)).toBe(true);
    expect(withinClockSkew(unix + 300, NOW)).toBe(true);
    expect(withinClockSkew(unix - 301, NOW)).toBe(false);
    expect(withinClockSkew(unix + 301, NOW)).toBe(false);
  });
});
