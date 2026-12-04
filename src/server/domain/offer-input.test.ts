import { describe, expect, it } from "vitest";
import { createOfferSchema, issuesToDetails } from "@/server/domain/offer-input";
import { validCreateBody } from "@/server/offers/fixtures.test-utils";

const parse = (body: Record<string, unknown>) => createOfferSchema.safeParse(body);

const detailsFor = (body: Record<string, unknown>) => {
  const result = parse(body);
  if (result.success) throw new Error("expected the body to be rejected");
  return issuesToDetails(result.error);
};

describe("createOfferSchema", () => {
  it("accepts the PRD 10.6.3 example and fills in the defaults", () => {
    const result = parse(validCreateBody());
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.content_formats).toEqual([]);
    expect(result.data.min_followers).toBeNull();
    expect(result.data.beginner_friendly).toBe(false);
    expect(result.data.commercial_source).toBeNull();
  });

  it("defaults the windows to 14 days and the link mode to wrapper", () => {
    const body = validCreateBody();
    delete body.measurement_days;
    delete body.attribution_days;
    delete body.link_mode;
    delete body.require_draft_link;
    const result = parse(body);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.measurement_days).toBe(14);
    expect(result.data.attribution_days).toBe(14);
    expect(result.data.link_mode).toBe("wrapper");
    expect(result.data.require_draft_link).toBe(false);
  });

  describe("rejects a key that is not part of the contract, so a client cannot set it", () => {
    it.each(["status", "slug", "startup_id", "id", "slots_filled", "is_founding_listing", "listing_ends_at", "created_at", "disclosure_required", "is_featured"])(
      "%s",
      (key) => {
        const details = detailsFor({ ...validCreateBody(), [key]: key === "status" ? "live" : 1 });
        expect(details).toContainEqual({ field: key, rule: "unknown_field", message: `${key} is not allowed.` });
      },
    );

    it("including inside nested objects", () => {
      const body = validCreateBody();
      (body.usage_rights as Record<string, unknown>).extra = true;
      expect(detailsFor(body).map((d) => d.field)).toContain("usage_rights.extra");
    });
  });

  describe("field limits that mirror the database CHECK constraints", () => {
    const bad = (change: Record<string, unknown>) => detailsFor({ ...validCreateBody(), ...change });

    it("title is 5 to 100 characters", () => {
      expect(bad({ title: "abcd" })[0]).toMatchObject({ field: "title", rule: "min" });
      expect(bad({ title: "x".repeat(101) })[0]).toMatchObject({ field: "title", rule: "max" });
      expect(parse({ ...validCreateBody(), title: "abcde" }).success).toBe(true);
      expect(parse({ ...validCreateBody(), title: "x".repeat(100) }).success).toBe(true);
    });

    it("audience_problem is at most 600, must_show and no_go at most 400", () => {
      expect(bad({ audience_problem: "x".repeat(601) })[0]).toMatchObject({ field: "audience_problem", rule: "max" });
      expect(bad({ must_show: "x".repeat(401) })[0]).toMatchObject({ field: "must_show", rule: "max" });
      expect(bad({ no_go: "x".repeat(401) })[0]).toMatchObject({ field: "no_go", rule: "max" });
      expect(parse({ ...validCreateBody(), audience_problem: "x".repeat(600) }).success).toBe(true);
    });

    it("slots_total is 1 to 10 (C-14)", () => {
      expect(bad({ slots_total: 0 })[0]).toMatchObject({ field: "slots_total", rule: "min" });
      expect(bad({ slots_total: 11 })[0]).toMatchObject({ field: "slots_total", rule: "max" });
      expect(bad({ slots_total: 1.5 })[0]?.field).toBe("slots_total");
      expect(parse({ ...validCreateBody(), slots_total: 10 }).success).toBe(true);
    });

    it("allows only 7, 14 or 30 days for the windows", () => {
      expect(bad({ measurement_days: 10 })[0]?.field).toBe("measurement_days");
      expect(bad({ attribution_days: 0 })[0]?.field).toBe("attribution_days");
      for (const days of [7, 14, 30]) expect(parse({ ...validCreateBody(), measurement_days: days }).success).toBe(true);
    });

    it("allows at most 3 angle cards (C-15)", () => {
      const card = { hook: "A hook", reference_url: null };
      expect(bad({ angle_cards: [card, card, card, card] })[0]).toMatchObject({ field: "angle_cards", rule: "max" });
      expect(parse({ ...validCreateBody(), angle_cards: [card, card, card] }).success).toBe(true);
    });

    it("needs at least one platform, from the allowed list, each once", () => {
      expect(bad({ platforms: [] })[0]).toMatchObject({ field: "platforms", rule: "min" });
      expect(bad({ platforms: ["myspace"] })[0]?.field).toBe("platforms.0");
      expect(bad({ platforms: ["youtube", "youtube"] })[0]?.field).toBe("platforms");
    });

    it("limits objective and deliverable_type to the PRD enums", () => {
      expect(bad({ objective: "sales" })[0]).toMatchObject({ field: "objective", rule: "enum" });
      expect(bad({ deliverable_type: "billboard" })[0]).toMatchObject({ field: "deliverable_type", rule: "enum" });
      for (const objective of ["signups", "trials", "purchases", "ugc_assets", "traffic"]) {
        expect(parse({ ...validCreateBody(), objective }).success).toBe(true);
      }
    });
  });

  describe("product_url and angle-card links must be safe to redirect to", () => {
    const withUrl = (product_url: string) => parse({ ...validCreateBody(), product_url });

    it("accepts a plain https URL", () => {
      expect(withUrl("https://example.com").success).toBe(true);
      expect(withUrl("https://app.example.com/pricing?x=1").success).toBe(true);
    });

    it.each([
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "http://example.com",
      "ftp://example.com",
      "//example.com",
      "example.com",
      "https://user:pass@example.com",
      "https://localhost",
      "not a url",
      "",
    ])("rejects %j", (url) => {
      expect(withUrl(url).success).toBe(false);
    });

    it("applies the same rule to an angle card's reference_url", () => {
      const body = validCreateBody();
      body.angle_cards = [{ hook: "Hook", reference_url: "javascript:alert(1)" }];
      expect(detailsFor(body)[0]?.field).toBe("angle_cards.0.reference_url");
    });
  });

  describe("terms", () => {
    it("rejects a float in the terms with the PRD error shape: field and rule", () => {
      const body = validCreateBody();
      // float-ok: deliberate fractional cents, proves the validator rejects non-integer money
      (body.terms as Record<string, unknown>).baseCents = 2500.5;
      const [detail] = detailsFor(body);
      expect(detail?.field).toBe("terms.baseCents");
      expect(detail?.rule).toBe("type");
    });

    it("rejects terms of the wrong shape", () => {
      expect(detailsFor({ ...validCreateBody(), terms: "free" })[0]?.field).toBe("terms");
      const body = validCreateBody();
      delete (body.terms as Record<string, unknown>).bonus;
      expect(detailsFor(body)[0]?.field).toBe("terms.bonus");
    });
  });

  describe("deliverable_schedule (accepted, validated, not stored)", () => {
    it("is optional", () => {
      const body = validCreateBody();
      delete body.deliverable_schedule;
      expect(parse(body).success).toBe(true);
    });

    it("needs ISO times and unique deliverable numbers", () => {
      expect(detailsFor({ ...validCreateBody(), deliverable_schedule: [{ seq: 1, due_at: "next friday" }] })[0]?.field).toBe(
        "deliverable_schedule.0.due_at",
      );
      expect(
        detailsFor({
          ...validCreateBody(),
          deliverable_schedule: [
            { seq: 1, due_at: "2026-12-28T12:00:00Z" },
            { seq: 1, due_at: "2026-12-29T12:00:00Z" },
          ],
        })[0]?.field,
      ).toBe("deliverable_schedule");
    });
  });

  it("reports every problem in one pass", () => {
    const details = detailsFor({ ...validCreateBody(), title: "x", slots_total: 99, objective: "nope" });
    expect(details.map((d) => d.field).sort()).toEqual(["objective", "slots_total", "title"]);
  });

  it("rejects a body that is not an object at all", () => {
    for (const body of [null, [], "offer", 7]) {
      expect(createOfferSchema.safeParse(body).success).toBe(false);
    }
  });
});
