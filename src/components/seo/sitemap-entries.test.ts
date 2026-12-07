import { describe, expect, it } from "vitest";
import { sitemapEntries } from "@/components/seo/sitemap-entries";

const origin = "https://app.example.com";
describe("sitemapEntries", () => {
  it("lists only the home page while the board is off", () => {
    expect(sitemapEntries(origin, { boardEnabled: false, applicationsEnabled: false })).toEqual([{ url: origin }]);
  });
  it("adds the board when it is on, and never an apply page", () => {
    const urls = sitemapEntries(origin, { boardEnabled: true, applicationsEnabled: true }).map((entry) => entry.url);
    expect(urls).toEqual([origin, `${origin}/offers`]);
    expect(urls.some((url) => url.includes("/apply"))).toBe(false);
  });
});
