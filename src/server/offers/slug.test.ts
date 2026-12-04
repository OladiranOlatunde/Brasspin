import { describe, expect, it } from "vitest";
import { buildSlug, randomSlugSuffix, slugify } from "@/server/offers/slug";

describe("slugify", () => {
  it("lowercases and joins words with hyphens", () => {
    expect(slugify("Make 5 short videos")).toBe("make-5-short-videos");
  });

  it("drops punctuation, accents and emoji", () => {
    expect(slugify("Café résumé: 10x faster!!")).toBe("cafe-resume-10x-faster");
    expect(slugify("Launch 🚀 day")).toBe("launch-day");
  });

  it("trims hyphens at both ends and collapses runs", () => {
    expect(slugify("  --hello   world--  ")).toBe("hello-world");
  });

  it("never returns an empty slug", () => {
    expect(slugify("!!!")).toBe("offer");
    expect(slugify("🚀🚀")).toBe("offer");
  });

  it("keeps the base short and never ends it with a hyphen", () => {
    const slug = slugify(`${"word ".repeat(40)}`);
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("only ever produces characters that are safe in a URL path", () => {
    expect(slugify("A/B <script>alert(1)</script> ../../etc")).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});

describe("randomSlugSuffix and buildSlug", () => {
  it("gives four characters from an alphabet without look-alikes", () => {
    for (let i = 0; i < 50; i += 1) expect(randomSlugSuffix()).toMatch(/^[a-hjkmnp-z2-9]{4}$/);
  });

  it("is driven by the byte source, so it is testable", () => {
    expect(randomSlugSuffix(() => 0)).toBe("aaaa");
    expect(randomSlugSuffix(() => 1)).toBe("bbbb");
  });

  it("makes a slug like the PRD example, matching the schema's URL shape", () => {
    expect(buildSlug("Make 5 short videos", "x7k2")).toBe("make-5-short-videos-x7k2");
    expect(buildSlug("Make 5 short videos", "x7k2")).toMatch(/^[a-z0-9][a-z0-9-]{0,119}$/);
  });
});
