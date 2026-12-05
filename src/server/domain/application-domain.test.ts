import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { acceptInputSchema, applyInputSchema } from "@/server/domain/application-input";
import { canonicalJson } from "@/server/domain/canonical-json";
import { issuesToDetails } from "@/server/domain/offer-input";
import { freezeTerms, hashTerms } from "@/server/domain/terms-hash";
import type { Terms } from "@/server/domain/terms";

const valid = () => ({
  pitch: "I make dev tool walkthroughs; 40k views avg on YouTube.",
  uses_product: "tried",
  uses_note: "Used the free tier last month.",
  work_links: ["https://youtube.com/watch?v=abc123"],
  platform: "youtube",
  handle: "alexmakesvideos",
  active_deals_self_reported: "0-2",
});

const detailsFor = (body: Record<string, unknown>) => {
  const result = applyInputSchema.safeParse(body);
  if (result.success) throw new Error("expected the body to be rejected");
  return issuesToDetails(result.error);
};

describe("applyInputSchema", () => {
  it("accepts the PRD 10.6.3 example", () => {
    const parsed = applyInputSchema.parse(valid());
    expect(parsed).toMatchObject({ uses_product: "tried", platform: "youtube", active_deals_self_reported: "0-2" });
    expect(parsed.display_name).toBeNull();
    expect(parsed.comprehension_note).toBeNull();
    expect(parsed.adult_attested).toBeUndefined();
  });

  it("only needs the five required fields", () => {
    const parsed = applyInputSchema.parse({ pitch: "Hi", uses_product: "no", work_links: ["https://a.example.com"], platform: "x", handle: "alex" });
    expect(parsed.uses_note).toBeNull();
    expect(parsed.active_deals_self_reported).toBeNull();
    expect(parsed.angle_index).toBeNull();
    expect(parsed.formats).toEqual([]);
    expect(parsed.audience_countries).toEqual([]);
  });

  it("normalises the handle: drops leading @, trims, lower-cases", () => {
    expect(applyInputSchema.parse({ ...valid(), handle: "  @@Alex.Makes_Videos-1 " }).handle).toBe("alex.makes_videos-1");
  });

  it("normalises audience countries to upper case and trims formats", () => {
    const parsed = applyInputSchema.parse({ ...valid(), audience_countries: [" us", "gb "], formats: [" Short video "] });
    expect(parsed.audience_countries).toEqual(["US", "GB"]);
    expect(parsed.formats).toEqual(["Short video"]);
  });

  it("accepts angle_index 0, 1 and 2 and null, and rejects 3, -1 and 1.5", () => {
    for (const ok of [0, 1, 2, null]) expect(applyInputSchema.safeParse({ ...valid(), angle_index: ok }).success).toBe(true);
    for (const bad of [3, -1, 1.5, "1"]) expect(applyInputSchema.safeParse({ ...valid(), angle_index: bad }).success).toBe(false);
  });

  it("limits audience countries to three and formats to ten", () => {
    expect(applyInputSchema.safeParse({ ...valid(), audience_countries: ["US", "GB", "DE"] }).success).toBe(true);
    expect(detailsFor({ ...valid(), audience_countries: ["US", "GB", "DE", "FR"] })[0]).toMatchObject({ field: "audience_countries" });
    const eleven = Array.from({ length: 11 }, (_, i) => `format ${i}`);
    expect(detailsFor({ ...valid(), formats: eleven })[0]).toMatchObject({ field: "formats" });
  });

  it("turns blank optional text into null and trims", () => {
    const parsed = applyInputSchema.parse({ ...valid(), uses_note: "   ", comprehension_note: "  It does X for Y.  ", display_name: " Alex " });
    expect(parsed.uses_note).toBeNull();
    expect(parsed.comprehension_note).toBe("It does X for Y.");
    expect(parsed.display_name).toBe("Alex");
  });

  it("keeps line breaks in the pitch", () => {
    expect(applyInputSchema.parse({ ...valid(), pitch: "Line one\nLine two" }).pitch).toBe("Line one\nLine two");
  });

  describe("pitch (1 to 500 characters)", () => {
    it("accepts 500 and rejects 501 and empty", () => {
      expect(applyInputSchema.safeParse({ ...valid(), pitch: "a".repeat(500) }).success).toBe(true);
      expect(applyInputSchema.safeParse({ ...valid(), pitch: "a".repeat(501) }).success).toBe(false);
      expect(applyInputSchema.safeParse({ ...valid(), pitch: "   " }).success).toBe(false);
    });

    it("counts code points, so 500 emoji fit and 501 do not (Postgres char_length)", () => {
      expect(applyInputSchema.safeParse({ ...valid(), pitch: "\u{1F600}".repeat(500) }).success).toBe(true);
      expect(applyInputSchema.safeParse({ ...valid(), pitch: "\u{1F600}".repeat(501) }).success).toBe(false);
    });

    it("rejects a control character", () => {
      expect(applyInputSchema.safeParse({ ...valid(), pitch: "a\u0000b" }).success).toBe(false);
    });
  });

  it("limits the notes to 200 characters", () => {
    expect(applyInputSchema.safeParse({ ...valid(), uses_note: "a".repeat(201) }).success).toBe(false);
    expect(applyInputSchema.safeParse({ ...valid(), comprehension_note: "a".repeat(201) }).success).toBe(false);
    expect(applyInputSchema.safeParse({ ...valid(), uses_note: "a".repeat(200) }).success).toBe(true);
  });

  it.each(["yes", "no", "tried"])("accepts uses_product %s", (value) => {
    expect(applyInputSchema.safeParse({ ...valid(), uses_product: value }).success).toBe(true);
  });

  it.each(["maybe", "", "YES", 1])("rejects uses_product %j", (value) => {
    expect(applyInputSchema.safeParse({ ...valid(), uses_product: value }).success).toBe(false);
  });

  describe("work_links", () => {
    it("needs one to five https links", () => {
      expect(applyInputSchema.safeParse({ ...valid(), work_links: [] }).success).toBe(false);
      expect(applyInputSchema.safeParse({ ...valid(), work_links: Array(5).fill("https://a.example.com/x") }).success).toBe(true);
      expect(applyInputSchema.safeParse({ ...valid(), work_links: Array(6).fill("https://a.example.com/x") }).success).toBe(false);
    });

    it.each(["http://a.example.com", "javascript:alert(1)", "data:text/html,hi", "https://u:p@a.example.com", "not a url"])(
      "rejects %s",
      (link) => {
        expect(applyInputSchema.safeParse({ ...valid(), work_links: [link] }).success).toBe(false);
      },
    );
  });

  it.each(["youtube", "tiktok", "instagram", "x"])("accepts platform %s", (platform) => {
    expect(applyInputSchema.safeParse({ ...valid(), platform }).success).toBe(true);
  });

  it.each(["other", "myspace", "", "YouTube"])("rejects platform %j", (platform) => {
    expect(applyInputSchema.safeParse({ ...valid(), platform }).success).toBe(false);
  });

  it.each(["0-2", "3-5", "6+"])("accepts active deals band %s", (band) => {
    expect(applyInputSchema.safeParse({ ...valid(), active_deals_self_reported: band }).success).toBe(true);
  });

  it("rejects an active deals band that is not one of the three", () => {
    expect(applyInputSchema.safeParse({ ...valid(), active_deals_self_reported: "10" }).success).toBe(false);
  });

  describe("display_name (2 to 60 characters, one line)", () => {
    it.each(["A", "a".repeat(61), "Al\nex", "Al\u0000ex"])("rejects %j", (display_name) => {
      expect(applyInputSchema.safeParse({ ...valid(), display_name }).success).toBe(false);
    });

    it("accepts 2 and 60", () => {
      expect(applyInputSchema.safeParse({ ...valid(), display_name: "Al" }).success).toBe(true);
      expect(applyInputSchema.safeParse({ ...valid(), display_name: "a".repeat(60) }).success).toBe(true);
    });
  });

  it("takes adult_attested only as a boolean", () => {
    expect(applyInputSchema.safeParse({ ...valid(), adult_attested: true }).success).toBe(true);
    expect(applyInputSchema.safeParse({ ...valid(), adult_attested: "true" }).success).toBe(false);
  });

  it.each(["status", "creator_id", "offer_id", "id", "social_account_id", "decided_at", "created_at", "user_id"])(
    "rejects %s in the body, so a client cannot set server fields or name another tenant",
    (field) => {
      expect(detailsFor({ ...valid(), [field]: "x" })).toContainEqual(expect.objectContaining({ field, rule: "unknown_field" }));
    },
  );

  it("names the missing required fields", () => {
    const fields = detailsFor({}).map((detail) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(["pitch", "uses_product", "work_links", "platform"]));
  });
});

describe("acceptInputSchema", () => {
  it("accepts an empty body and a promo code", () => {
    expect(acceptInputSchema.parse({})).toEqual({ promo_code: null });
    expect(acceptInputSchema.parse({ promo_code: " ALEX20 " })).toEqual({ promo_code: "ALEX20" });
    expect(acceptInputSchema.parse({ promo_code: "" })).toEqual({ promo_code: null });
  });

  it.each(["A", "-abc", "ab cd", "ab/cd", "a".repeat(41), "caf\u00e9", "ab\ncd"])("rejects promo code %j", (promo_code) => {
    expect(acceptInputSchema.safeParse({ promo_code }).success).toBe(false);
  });

  it.each(["application_id", "status", "terms", "terms_hash", "deal_id", "slots_filled"])("rejects %s", (field) => {
    expect(acceptInputSchema.safeParse({ [field]: "x" }).success).toBe(false);
  });
});

describe("canonicalJson", () => {
  it("sorts keys at every level and has no whitespace", () => {
    expect(canonicalJson({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[3,{"y":2,"z":1}]},"b":1}');
  });

  it("leaves out undefined values, as JSON.stringify does", () => {
    expect(canonicalJson({ a: 1, b: undefined })).toBe('{"a":1}');
  });
});

const terms = (): Terms => ({
  currency: "USD",
  deliverablesTotal: 5,
  baseCents: 50_000,
  totalCapCents: 100_000,
  bonus: {
    capCents: 50_000,
    views: {
      mode: "best_deliverable_only",
      minViewsGate: 1_000,
      tiers: [
        { thresholdViews: 100_000, amountCents: 10_000 },
        { thresholdViews: 250_000, amountCents: 25_000 },
      ],
    },
  },
});

describe("hashTerms and freezeTerms (INV-13)", () => {
  it("is SHA-256 of the canonical JSON, as 64 lower-case hex characters", () => {
    const expected = createHash("sha256").update(canonicalJson(terms())).digest("hex");
    expect(hashTerms(terms())).toBe(expected);
    expect(hashTerms(terms())).toMatch(/^[0-9a-f]{64}$/);
  });

  it("does not depend on key order", () => {
    const original = terms();
    const reordered: Terms = {
      bonus: original.bonus,
      totalCapCents: original.totalCapCents,
      baseCents: original.baseCents,
      deliverablesTotal: original.deliverablesTotal,
      currency: original.currency,
    };
    expect(hashTerms(reordered)).toBe(hashTerms(original));
  });

  it("changes when any term changes, including a single cent", () => {
    const base = hashTerms(terms());
    const cents = terms();
    cents.baseCents = 50_001;
    const tier = terms();
    (tier.bonus.views?.tiers[0] as { amountCents: number }).amountCents = 10_001;
    expect(new Set([base, hashTerms(cents), hashTerms(tier)]).size).toBe(3);
  });

  it("freezes a copy: changing the original afterwards changes neither the snapshot nor the hash", () => {
    const original = terms();
    const frozen = freezeTerms(original);
    original.baseCents = 1;
    (original.bonus.views?.tiers[0] as { amountCents: number }).amountCents = 1;
    expect(frozen.snapshot).toEqual(terms());
    expect(frozen.hash).toBe(hashTerms(terms()));
    expect(hashTerms(frozen.snapshot)).toBe(frozen.hash);
  });
});
