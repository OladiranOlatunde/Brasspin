import { describe, expect, it } from "vitest";
import { SAMPLE_RESULTS } from "./mock-results";
import { buildSnippet, formatStamp, sourceKind, stepRate, stepRates, viewsDisplay } from "./results-model";

describe("stepRate", () => {
  it("is whole tenths of a percent by integer maths", () => {
    expect(stepRate(64, 500)).toBe("12.8%");
    expect(stepRate(500, 1300)).toBe("38.5%");
  });
  it("states nothing when either side is under 50", () => {
    expect(stepRate(49, 500)).toBeNull();
    expect(stepRate(500, 49)).toBeNull();
  });
});

describe("sourceKind: 'verified' is only said for a source that is verified", () => {
  it("creator-reported is never verified, even if the flag says so", () => expect(sourceKind("creator_reported", true)).toBe("reported"));
  it("link page is a lower bound, never verified", () => expect(sourceKind("link_page", true)).toBe("link_page"));
  it("a checkable source is verified only when the contract says so", () => {
    expect(sourceKind("youtube_api", true)).toBe("verified");
    expect(sourceKind("pixel", false)).toBe("reported");
  });
});

describe("viewsDisplay: no view count is a platform number unless YouTube says so", () => {
  it("YouTube API and verified: verified", () => expect(viewsDisplay({ views: 100, views_source: "youtube_api", views_verified: true })).toEqual({ value: 100, kind: "verified" }));
  it("YouTube API but not verified: reported", () => expect(viewsDisplay({ views: 100, views_source: "youtube_api", views_verified: false }).kind).toBe("reported"));
  it("any other source, even flagged verified: reported", () => {
    for (const source of ["pixel", "link_page", "server_event", "stripe", "creator_reported"] as const) {
      expect(viewsDisplay({ views: 100, views_source: source, views_verified: true }).kind).toBe("reported");
    }
  });
  it("no number: none", () => expect(viewsDisplay({ views: null, views_source: null, views_verified: false })).toEqual({ value: null, kind: "reported" }));
});

describe("stepRates", () => {
  it("rates each step against the stage before and skips the commercial stage", () => {
    const rates = stepRates(SAMPLE_RESULTS);
    expect(rates.engagement).toBe("4.3%");
    expect(rates.traffic).toBe("38.5%");
    expect(rates.acquisition).toBe("12.8%");
    expect(rates.commercial).toBeUndefined();
  });
});

describe("buildSnippet: the public key and an https address only", () => {
  const ok = { site_key: "pk_sample_0123abcd", script_url: "https://example.com/p.js" };
  it("builds the one-line snippet", () => expect(buildSnippet(ok)).toBe('<script async src="https://example.com/p.js" data-site="pk_sample_0123abcd"></script>'));
  it("builds nothing without both parts", () => {
    expect(buildSnippet({ ...ok, site_key: null })).toBeNull();
    expect(buildSnippet({ ...ok, script_url: null })).toBeNull();
  });
  it("refuses a key that is not key-shaped, so markup or a long secret never reaches the copied text", () => {
    for (const key of ['a"b', "<x>", "short", "x".repeat(65), "has space 1234"]) expect(buildSnippet({ ...ok, site_key: key })).toBeNull();
  });
  it("refuses an address that is not plain https", () => {
    for (const url of ["http://example.com/p.js", "javascript:alert(1)", "https://u:p@example.com/p.js", 'https://example.com/p.js"onload="x', "not a url"]) {
      expect(buildSnippet({ ...ok, script_url: url })).toBeNull();
    }
  });
});

describe("formatStamp", () => {
  it("is absolute, in UTC", () => expect(formatStamp("2026-12-07T09:30:00.000Z")).toBe("Mon 7 Dec 2026, 09:30 UTC"));
  it("leaves a malformed value alone", () => expect(formatStamp("soon")).toBe("soon"));
});
