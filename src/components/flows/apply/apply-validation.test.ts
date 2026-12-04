import { describe, expect, it } from "vitest";
import { INITIAL_APPLY_DRAFT, type ApplyDraft } from "./apply-draft";
import { APPLY_LIMITS } from "./apply-limits";
import { filledLinks, firstInvalidApplyField, invalidLinkRows, validateApplication } from "./apply-validation";

const FIRST = { firstApplication: true };
const RETURNING = { firstApplication: false };

const VALID: ApplyDraft = {
  pitch: "I make short product walkthroughs for developers.",
  usesProduct: "tried",
  usesNote: "",
  platform: "youtube",
  workLinks: ["https://example.com/my-video"],
  activeDeals: null,
  comprehensionNote: "",
  displayName: "Ada Quill",
  termsAccepted: true,
  adultAttested: true,
};

describe("validateApplication", () => {
  it("accepts a complete first application; every optional field may stay empty", () => {
    expect(validateApplication(VALID, FIRST)).toEqual({});
    expect(validateApplication({ ...VALID, activeDeals: "3-5", usesNote: "x", comprehensionNote: "y" }, FIRST)).toEqual({});
  });

  it("asks for everything required on an empty first application, in screen order", () => {
    const errors = validateApplication(INITIAL_APPLY_DRAFT, FIRST);
    expect(errors).toEqual({
      displayName: "ap.err.name",
      pitch: "ap.err.pitch",
      platform: "ap.err.platform",
      usesProduct: "ap.err.use",
      workLinks: "ap.err.link",
      terms: "ap.err.terms",
      adult: "ap.err.adult",
    });
    expect(firstInvalidApplyField(errors)).toBe("displayName");
  });

  it("does not ask a returning creator for a name or the 18+ tick", () => {
    const errors = validateApplication({ ...VALID, displayName: "", adultAttested: false }, RETURNING);
    expect(errors).toEqual({});
    expect(Object.keys(validateApplication(INITIAL_APPLY_DRAFT, RETURNING))).not.toContain("adult");
    expect(Object.keys(validateApplication(INITIAL_APPLY_DRAFT, RETURNING))).not.toContain("displayName");
  });

  it("requires the 18+ attestation on a first application (PRD US-04, R21)", () => {
    expect(validateApplication({ ...VALID, adultAttested: false }, FIRST).adult).toBe("ap.err.adult");
  });

  it("measures the pitch after trimming, at the boundaries (1 to 500)", () => {
    const at = (n: number) => validateApplication({ ...VALID, pitch: ` ${"a".repeat(n)} ` }, FIRST).pitch;
    expect(at(0)).toBe("ap.err.pitch");
    expect(at(1)).toBeUndefined();
    expect(at(APPLY_LIMITS.PITCH_MAX)).toBeUndefined();
    expect(at(APPLY_LIMITS.PITCH_MAX + 1)).toBe("ap.err.pitch.max");
  });

  it("counts code points, not UTF-16 units, as the server does", () => {
    expect(validateApplication({ ...VALID, pitch: "😀".repeat(APPLY_LIMITS.PITCH_MAX) }, FIRST).pitch).toBeUndefined();
    expect(validateApplication({ ...VALID, pitch: "😀".repeat(APPLY_LIMITS.PITCH_MAX + 1) }, FIRST).pitch).toBe(
      "ap.err.pitch.max",
    );
  });

  it("rejects control characters but allows line breaks", () => {
    expect(validateApplication({ ...VALID, pitch: "line one\nline two" }, FIRST).pitch).toBeUndefined();
    expect(validateApplication({ ...VALID, pitch: "bad\u0007text" }, FIRST).pitch).toBe("ap.err.pitch.max");
  });

  it("limits the optional notes to 200", () => {
    expect(validateApplication({ ...VALID, usesNote: "a".repeat(APPLY_LIMITS.NOTE_MAX) }, FIRST).usesNote).toBeUndefined();
    expect(validateApplication({ ...VALID, usesNote: "a".repeat(APPLY_LIMITS.NOTE_MAX + 1) }, FIRST).usesNote).toBe(
      "ap.err.note.max",
    );
    expect(
      validateApplication({ ...VALID, comprehensionNote: "a".repeat(APPLY_LIMITS.COMPREHENSION_MAX + 1) }, FIRST)
        .comprehensionNote,
    ).toBe("ap.err.compre.max");
  });

  it("bounds the display name to 2 to 60 characters", () => {
    const name = (displayName: string) => validateApplication({ ...VALID, displayName }, FIRST).displayName;
    expect(name("A")).toBe("ap.err.name");
    expect(name("Ad")).toBeUndefined();
    expect(name("a".repeat(60))).toBeUndefined();
    expect(name("a".repeat(61))).toBe("ap.err.name");
    expect(name("Ada\nQuill")).toBe("ap.err.name");
  });

  it("requires a platform and a product answer", () => {
    expect(validateApplication({ ...VALID, platform: null }, FIRST).platform).toBe("ap.err.platform");
    expect(validateApplication({ ...VALID, usesProduct: null }, FIRST).usesProduct).toBe("ap.err.use");
  });

  it("requires the terms tick", () => {
    expect(validateApplication({ ...VALID, termsAccepted: false }, FIRST).terms).toBe("ap.err.terms");
  });
});

describe("work links", () => {
  it("needs at least one link; blank extra rows are ignored", () => {
    expect(validateApplication({ ...VALID, workLinks: ["", ""] }, FIRST).workLinks).toBe("ap.err.link");
    expect(validateApplication({ ...VALID, workLinks: ["https://example.com/a", "  "] }, FIRST).workLinks).toBeUndefined();
    expect(filledLinks({ ...VALID, workLinks: [" https://example.com/a ", "", "https://example.com/b"] })).toEqual([
      "https://example.com/a",
      "https://example.com/b",
    ]);
  });

  it.each([
    "example.com",
    "http://example.com/x",
    "javascript:alert(1)",
    "https://user:pass@example.com",
    "https://exa mple.com",
    "https://localhost",
  ])("rejects the link %j and marks only its row", (link) => {
    const draft = { ...VALID, workLinks: ["https://example.com/ok", link] };
    expect(validateApplication(draft, FIRST).workLinks).toBe("ap.err.link");
    expect(invalidLinkRows(draft)).toEqual([false, true]);
  });

  it("rejects a link over the length limit", () => {
    const long = `https://example.com/${"a".repeat(APPLY_LIMITS.LINK_MAX)}`;
    expect(validateApplication({ ...VALID, workLinks: [long] }, FIRST).workLinks).toBe("ap.err.link");
  });
});
