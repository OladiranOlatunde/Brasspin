import { describe, expect, it } from "vitest";
import { CURRENT_CANON_VERSION, canonicalFor, hashCanonical, isKnownCanonVersion, verifyCanonicalHash } from "@/server/domain/canon";

// OQ-62 fixed vectors for canon_version 1. These strings and digests must never change. If one
// fails, the rules changed: add canon_version 2 instead, and leave these as they are.
const VECTORS: { name: string; value: unknown; json: string; sha256: string }[] = [
  { name: "empty object", value: {}, json: "{}", sha256: "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a" },
  { name: "sorted keys", value: { b: 1, a: 2 }, json: '{"a":2,"b":1}', sha256: "d3626ac30a87e6f7a6428233b3c68299976865fa5508e4267c5415c76af7a772" },
  { name: "nested, arrays keep order", value: { z: [3, 1, { y: 1, x: 2 }], a: null }, json: '{"a":null,"z":[3,1,{"x":2,"y":1}]}', sha256: "4fb35eeefda8671d26f65194947313636232a78cc27b93583cf1c199a53478a5" },
  { name: "undefined key dropped", value: { a: 1, b: undefined }, json: '{"a":1}', sha256: "015abd7f5cc57a2dd94b7590f04ad8084273905ee33ec5cebeae62276a97f862" },
  { name: "unicode and escapes", value: { s: 'é"\n' }, json: '{"s":"é\\"\\n"}', sha256: "34cefa01ca0e03845977fc0345f4e7dabcae827baee691c2dd81169231685ca7" },
  { name: "integer cents", value: { totalCapCents: 250000, bonus: [{ perCents: 500 }] }, json: '{"bonus":[{"perCents":500}],"totalCapCents":250000}', sha256: "a841645e099882fc521384349edb1eabcbf8ab408dac6e22a795119ee73b44b1" },
];

describe("canon_version 1 vectors (OQ-62)", () => {
  it("is the current version", () => {
    expect(CURRENT_CANON_VERSION).toBe(1);
    expect(isKnownCanonVersion(1)).toBe(true);
  });

  for (const vector of VECTORS) {
    it(`${vector.name}: canonical string is fixed`, () => {
      expect(canonicalFor(1)(vector.value)).toBe(vector.json);
    });
  }

  it("digests are fixed", () => {
    expect(VECTORS.map((vector) => hashCanonical(vector.value, 1))).toEqual(VECTORS.map((vector) => vector.sha256));
  });

  it("key order does not change the hash", () => {
    expect(hashCanonical({ a: 1, b: { c: 2, d: 3 } })).toBe(hashCanonical({ b: { d: 3, c: 2 }, a: 1 }));
  });
});

describe("verifyCanonicalHash", () => {
  const value = { a: 1 };
  const hash = hashCanonical(value, 1);

  it("accepts the right value under the stored version", () => {
    expect(verifyCanonicalHash(value, hash, 1)).toBe(true);
  });

  it("rejects a changed value", () => {
    expect(verifyCanonicalHash({ a: 2 }, hash, 1)).toBe(false);
  });

  it("rejects an unknown version without throwing", () => {
    expect(verifyCanonicalHash(value, hash, 2)).toBe(false);
    expect(verifyCanonicalHash(value, hash, 0)).toBe(false);
    expect(verifyCanonicalHash(value, hash, 1.5)).toBe(false);
  });

  it("hashCanonical throws on an unknown version", () => {
    expect(() => hashCanonical(value, 99)).toThrow(/canon_version/);
  });
});
