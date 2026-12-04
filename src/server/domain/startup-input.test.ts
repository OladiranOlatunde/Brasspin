import { describe, expect, it } from "vitest";
import { issuesToDetails } from "@/server/domain/offer-input";
import { putStartupSchema, startupSlugBase } from "@/server/domain/startup-input";

const valid = () => ({
  name: "Acme",
  website_url: "https://acme.example.com",
  pitch: "Invoices in a minute",
  country: "US",
});

const detailsFor = (body: Record<string, unknown>) => {
  const result = putStartupSchema.safeParse(body);
  if (result.success) throw new Error("expected the body to be rejected");
  return issuesToDetails(result.error);
};

describe("putStartupSchema", () => {
  it("accepts a full profile", () => {
    expect(putStartupSchema.parse(valid())).toEqual(valid());
  });

  it("defaults pitch and country to null when they are left out", () => {
    const { name, website_url } = valid();
    expect(putStartupSchema.parse({ name, website_url })).toEqual({ name, website_url, pitch: null, country: null });
  });

  it("turns a blank pitch or country into null", () => {
    const parsed = putStartupSchema.parse({ ...valid(), pitch: "   ", country: "" });
    expect(parsed.pitch).toBeNull();
    expect(parsed.country).toBeNull();
  });

  it("trims the name and the pitch", () => {
    const parsed = putStartupSchema.parse({ ...valid(), name: "  Acme  ", pitch: "  Hello  " });
    expect(parsed.name).toBe("Acme");
    expect(parsed.pitch).toBe("Hello");
  });

  describe("name (2 to 80 characters, as the database CHECK counts them)", () => {
    it.each([
      ["one character", "A"],
      ["only spaces", "   "],
      ["81 characters", "a".repeat(81)],
      ["a single emoji, which is one character to Postgres", "\u{1F600}"],
      ["a control character", "Ac\u0000me"],
      ["a newline", "Ac\nme"],
    ])("rejects %s", (_label, name) => {
      expect(putStartupSchema.safeParse({ ...valid(), name }).success).toBe(false);
    });

    it("accepts exactly 2 and exactly 80 characters", () => {
      expect(putStartupSchema.safeParse({ ...valid(), name: "Ab" }).success).toBe(true);
      expect(putStartupSchema.safeParse({ ...valid(), name: "a".repeat(80) }).success).toBe(true);
    });

    it("counts an emoji pair as two characters, so \u{1F600}\u{1F600} is long enough", () => {
      expect(putStartupSchema.safeParse({ ...valid(), name: "\u{1F600}\u{1F600}" }).success).toBe(true);
    });

    it("counts 80 emoji as 80 characters even though they are 160 UTF-16 units", () => {
      expect(putStartupSchema.safeParse({ ...valid(), name: "\u{1F600}".repeat(80) }).success).toBe(true);
      expect(putStartupSchema.safeParse({ ...valid(), name: "\u{1F600}".repeat(81) }).success).toBe(false);
    });
  });

  describe("pitch (at most 120 characters)", () => {
    it("accepts 120 and rejects 121", () => {
      expect(putStartupSchema.safeParse({ ...valid(), pitch: "a".repeat(120) }).success).toBe(true);
      expect(putStartupSchema.safeParse({ ...valid(), pitch: "a".repeat(121) }).success).toBe(false);
    });

    it("rejects a control character", () => {
      expect(putStartupSchema.safeParse({ ...valid(), pitch: "a\u0007b" }).success).toBe(false);
    });
  });

  describe("website_url", () => {
    it.each([
      ["http", "http://acme.example.com"],
      ["javascript:", "javascript:alert(1)"],
      ["data:", "data:text/html,hi"],
      ["credentials in the URL", "https://user:pass@acme.example.com"],
      ["a bare host", "https://localhost"],
      ["not a URL", "acme.com"],
      ["longer than 2048 characters", `https://acme.example.com/${"a".repeat(2048)}`],
    ])("rejects %s", (_label, website_url) => {
      expect(putStartupSchema.safeParse({ ...valid(), website_url }).success).toBe(false);
    });
  });

  describe("country (ISO 3166-1 alpha-2, upper case)", () => {
    it.each(["us", "USA", "U", "U1", "\u00dcS"])("rejects %s", (country) => {
      expect(putStartupSchema.safeParse({ ...valid(), country }).success).toBe(false);
    });
  });

  it("rejects a field it does not know, so nothing can set the slug, owner or founding number", () => {
    for (const key of ["slug", "owner_user_id", "founding_partner_number", "id", "logo_key"]) {
      const details = detailsFor({ ...valid(), [key]: "x" });
      expect(details).toContainEqual(expect.objectContaining({ field: key, rule: "unknown_field" }));
    }
  });

  it("rejects a missing name and a missing website", () => {
    expect(detailsFor({ website_url: valid().website_url }).map((d) => d.field)).toContain("name");
    expect(detailsFor({ name: "Acme" }).map((d) => d.field)).toContain("website_url");
  });
});

describe("startupSlugBase", () => {
  it("lower-cases, strips accents and joins words with hyphens", () => {
    expect(startupSlugBase("Caf\u00e9 Mo\u00f1o Inc.")).toBe("cafe-mono-inc");
  });

  it("falls back to a fixed word when nothing usable is left", () => {
    expect(startupSlugBase("\u{1F600}\u{1F600}")).toBe("startup");
  });

  it("stays within the slug limit", () => {
    expect(startupSlugBase("a".repeat(80)).length).toBeLessThanOrEqual(60);
  });
});
