import { describe, expect, it } from "vitest";
import { INITIAL_APPLY_DRAFT, type ApplyDraft } from "./apply-draft";
import { toApplyPayload } from "./apply-payload";

const DRAFT: ApplyDraft = {
  pitch: "  I make walkthroughs.  ",
  angleIndex: 1,
  angleChosen: true,
  usesProduct: "yes",
  usesNote: "  ",
  platform: "tiktok",
  handle: "@AdaQuill",
  workLinks: [" https://example.com/a ", "", "https://example.com/b"],
  formats: ["Video", "Short video"],
  audienceCountries: ["us", "ng"],
  activeDeals: "0-2",
  comprehensionNote: "A notes app for teams.",
  displayName: " Ada Quill ",
  termsAccepted: true,
  adultAttested: true,
};

describe("toApplyPayload", () => {
  it("builds the snake_case body the endpoint expects, with a name and the attestation on a first application", () => {
    expect(toApplyPayload(DRAFT, { firstApplication: true })).toEqual({
      pitch: "I make walkthroughs.",
      angle_index: 1,
      uses_product: "yes",
      uses_note: null,
      work_links: ["https://example.com/a", "https://example.com/b"],
      platform: "tiktok",
      handle: "adaquill",
      active_deals_self_reported: "0-2",
      comprehension_note: "A notes app for teams.",
      formats: ["Video", "Short video"],
      audience_countries: ["US", "NG"],
      display_name: "Ada Quill",
      adult_attested: true,
    });
  });

  it("leaves the name and attestation out for a returning creator", () => {
    const body = toApplyPayload(DRAFT, { firstApplication: false });
    expect(body).not.toHaveProperty("display_name");
    expect(body).not.toHaveProperty("adult_attested");
  });

  it("sends only keys the endpoint knows (it rejects any other)", () => {
    const keys = Object.keys(toApplyPayload(DRAFT, { firstApplication: true }) ?? {}).sort();
    expect(keys).toEqual(
      [
        "active_deals_self_reported",
        "angle_index",
        "adult_attested",
        "comprehension_note",
        "display_name",
        "platform",
        "handle",
        "pitch",
        "uses_note",
        "uses_product",
        "work_links",
        "formats",
        "audience_countries",
      ].sort(),
    );
  });

  it("never carries a client-set status, creator or offer", () => {
    const body = JSON.stringify(toApplyPayload(DRAFT, { firstApplication: true }));
    for (const key of ["status", "creator_id", "offer_id", "decided_at", "social_account_id"]) {
      expect(body).not.toContain(key);
    }
  });

  it("returns null while a required choice is missing", () => {
    expect(toApplyPayload({ ...INITIAL_APPLY_DRAFT }, { firstApplication: true })).toBeNull();
  });
});
