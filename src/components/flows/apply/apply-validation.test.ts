import { describe, expect, it } from "vitest";
import { INITIAL_APPLY_DRAFT, type ApplyDraft } from "./apply-draft";
import { APPLY_LIMITS } from "./apply-limits";
import { filledLinks, firstInvalidApplyField, invalidLinkRows, validateApplication } from "./apply-validation";

const FIRST = { firstApplication: true };
const RETURNING = { firstApplication: false };

const VALID: ApplyDraft = {
  pitch: "I make short product walkthroughs for developers.",
  angleIndex: null,
  angleChosen: true,
  usesProduct: "tried",
  usesNote: "",
  platform: "youtube",
  handle: "@creator_1",
  workLinks: ["https://example.com/my-video"],
  formats: [],
  audienceCountries: [],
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
      angle: "ap.err.angle",
      platform: "ap.err.platform",
      handle: "ap.err.handle",
      usesProduct: "ap.err.use",
      workLinks: "ap.err.link",
      terms: "ap.err.terms",
      adult: "ap.err.adult",
    });
    expect(firstInvalidApplyField(errors)).toBe("displayName");
  });

  it("requires an explicit angle choice, including My own", () => {
    expect(validateApplication({ ...VALID, angleChosen: false }, FIRST).angle).toBe("ap.err.angle");
    expect(validateApplication({ ...VALID, angleIndex: null, angleChosen: true }, FIRST).angle).toBeUndefined();
    expect(validateApplication({ ...VALID, angleIndex: 2 }, { ...FIRST, angleCount: 2 }).angle).toBe("ap.err.angle");
  });

  it("accepts only platforms offered for this application", () => {
    expect(validateApplication({ ...VALID, platform: "youtube" }, { ...FIRST, allowedPlatforms: ["youtube"] }).platform).toBeUndefined();
    expect(validateApplication({ ...VALID, platform: "tiktok" }, { ...FIRST, allowedPlatforms: ["youtube"] }).platform).toBe("ap.err.platform");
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

  it("accepts a handle with an optional at-sign and rejects invalid characters or length", () => {
    expect(validateApplication({ ...VALID, handle: " @My.Handle-1 " }, FIRST).handle).toBeUndefined();
    expect(validateApplication({ ...VALID, handle: "@bad handle" }, FIRST).handle).toBe("ap.err.handle");
    expect(validateApplication({ ...VALID, handle: "a".repeat(65) }, FIRST).handle).toBe("ap.err.handle");
  });

  it("allows up to ten distinct free-text formats and three distinct country codes", () => {
    expect(validateApplication({ ...VALID, formats: ["Newsletter", "Short video"], audienceCountries: ["us", "NG", "GB"] }, FIRST)).toEqual({});
    expect(validateApplication({ ...VALID, formats: ["Video", "video"] }, FIRST).formats).toBe("ap.err.formats");
    expect(validateApplication({ ...VALID, formats: Array.from({ length: 11 }, (_, i) => `Format ${i}`) }, FIRST).formats).toBe("ap.err.formats");
    expect(validateApplication({ ...VALID, audienceCountries: ["US", "us"] }, FIRST).audienceCountries).toBe("ap.err.countries");
    expect(validateApplication({ ...VALID, audienceCountries: ["USA"] }, FIRST).audienceCountries).toBe("ap.err.countries");
    expect(validateApplication({ ...VALID, audienceCountries: ["US", "NG", "GB", "KE"] }, FIRST).audienceCountries).toBe("ap.err.countries");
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
