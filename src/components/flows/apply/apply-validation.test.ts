import { describe, expect, it } from "vitest";
import { INITIAL_APPLY_DRAFT, type ApplyDraft } from "./apply-draft";
import { APPLY_LIMITS } from "./apply-limits";
import { firstInvalidApplyField, validateApplication } from "./apply-validation";

const VALID: ApplyDraft = {
  angle: "I'd show it working on a real project.",
  productUse: "tried",
  link: "https://example.com/my-video",
  brandDeals: null,
  termsAccepted: true,
};

describe("validateApplication", () => {
  it("accepts a complete application; the brand-deals bucket is optional", () => {
    expect(validateApplication(VALID)).toEqual({});
    expect(validateApplication({ ...VALID, brandDeals: "mid" })).toEqual({});
  });

  it("asks for everything on an empty form, in screen order", () => {
    const errors = validateApplication(INITIAL_APPLY_DRAFT);
    expect(errors).toEqual({
      angle: "ap.err.angle",
      productUse: "ap.err.use",
      link: "ap.err.link",
      terms: "ap.err.terms",
    });
    expect(firstInvalidApplyField(errors)).toBe("angle");
  });

  it("measures the angle after trimming, at the boundaries", () => {
    const at = (n: number) => validateApplication({ ...VALID, angle: ` ${"a".repeat(n)} ` }).angle;
    expect(at(APPLY_LIMITS.ANGLE_MIN - 1)).toBe("ap.err.angle");
    expect(at(APPLY_LIMITS.ANGLE_MIN)).toBeUndefined();
    expect(at(APPLY_LIMITS.ANGLE_MAX)).toBeUndefined();
    expect(at(APPLY_LIMITS.ANGLE_MAX + 1)).toBe("ap.err.angle.max");
  });

  it.each([
    "example.com",
    "http://example.com/x",
    "javascript:alert(1)",
    "https://user:pass@example.com",
    "https://exa mple.com",
    "https://localhost",
    "",
  ])("rejects the link %j", (link) => {
    expect(validateApplication({ ...VALID, link }).link).toBe("ap.err.link");
  });

  it("rejects a link over the length limit", () => {
    expect(validateApplication({ ...VALID, link: `https://example.com/${"a".repeat(APPLY_LIMITS.LINK_MAX)}` }).link).toBe(
      "ap.err.link",
    );
  });

  it("requires the terms tick and a product answer", () => {
    expect(validateApplication({ ...VALID, termsAccepted: false }).terms).toBe("ap.err.terms");
    expect(validateApplication({ ...VALID, productUse: null }).productUse).toBe("ap.err.use");
  });

  it("finds no invalid field on a valid form", () => {
    expect(firstInvalidApplyField({})).toBeNull();
  });
});
