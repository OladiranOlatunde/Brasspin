import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isReservedLinkCode, makeLinkCode, normalizeLinkCode, RESERVED_LINK_CODES } from "@/server/domain/tracking/link-code";

// The CHECK on tracking_links.code.
const COLUMN_CHECK = /^[a-z0-9][a-z0-9-]{2,39}$/;

describe("reserved link codes", () => {
  it("reserves preview and healthcheck, the two /try paths the PRD uses", () => {
    expect([...RESERVED_LINK_CODES].sort()).toEqual(["healthcheck", "preview"]);
  });

  it.each(["preview", "Preview", "HEALTHCHECK", "healthcheck"])("%s is reserved and is never a lookup code", (code) => {
    expect(isReservedLinkCode(code)).toBe(true);
    expect(normalizeLinkCode(code)).toBeNull();
  });

  it("does not reserve codes that merely contain a reserved word", () => {
    for (const code of ["preview-1", "my-healthcheck", "previews", "alex-preview"]) {
      expect(isReservedLinkCode(code)).toBe(false);
      expect(normalizeLinkCode(code)).toBe(code);
    }
  });
});

describe("makeLinkCode", () => {
  it("joins the readable parts and the suffix: handle plus product (PRD US-07)", () => {
    expect(makeLinkCode(["Alex Rivera", "Acme"], "k3x9")).toBe("alex-rivera-acme-k3x9");
  });

  it("folds accents and drops symbols", () => {
    expect(makeLinkCode(["Zoë & Co.", "Café"], "ab12")).toBe("zoe-co-cafe-ab12");
  });

  it("falls back to link-{suffix} when the parts leave nothing", () => {
    expect(makeLinkCode(["", "!!!", "🙂"], "ab12")).toBe("link-ab12");
    expect(makeLinkCode([], "ab12")).toBe("link-ab12");
  });

  it("keeps the suffix and cuts the readable part to fit 40 characters", () => {
    const code = makeLinkCode(["a".repeat(100)], "zz99");
    expect(code).toHaveLength(40);
    expect(code.endsWith("-zz99")).toBe(true);
    expect(code).toMatch(COLUMN_CHECK);
  });

  it("never ends the readable part with a hyphen after cutting", () => {
    const code = makeLinkCode(["a".repeat(34) + "-bbb"], "zz99");
    expect(code).not.toContain("--");
    expect(code).toMatch(COLUMN_CHECK);
  });

  it("property: always satisfies the column CHECK, never reserved, whatever the parts and suffix", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: 4 }), fc.string(), (parts, suffix) => {
        const code = makeLinkCode(parts, suffix);
        expect(code).toMatch(COLUMN_CHECK);
        expect(isReservedLinkCode(code)).toBe(false);
        expect(normalizeLinkCode(code)).toBe(code);
      }),
      { numRuns: 500 },
    );
  });

  it("property: the same inputs give the same code (pure)", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: 3 }), fc.string(), (parts, suffix) => {
        expect(makeLinkCode(parts, suffix)).toBe(makeLinkCode(parts, suffix));
      }),
    );
  });

  it("a reserved word as the only part still gets a suffix and is not reserved", () => {
    expect(makeLinkCode(["preview"], "ab12")).toBe("preview-ab12");
    expect(isReservedLinkCode("preview-ab12")).toBe(false);
  });
});
