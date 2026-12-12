import { describe, expect, it } from "vitest";
import { toOfferListItem, type ApiOffer } from "./api-offers";

const offer: ApiOffer = {
  id: "offer-1",
  slug: "northwind-launch",
  status: "live",
  title: "Launch video",
  objective: "signups",
  deliverable_type: "sponsored_distribution",
  content_formats: ["Video", "Post"],
  target_regions: [],
  target_languages: [],
  usage_rights: { organic_repost: true, paid_ads_days: 0, spark_code: false, cross_post: false, collab_post: false },
  audience_problem: "Small teams miss decisions.",
  must_show: "Show the meeting notes.",
  no_go: "No unsupported claims.",
  terms: { deliverablesTotal: 2, baseCents: 35000 },
  slots_total: 3,
  slots_filled: 1,
  created_at: "2026-12-04T10:00:00.000Z",
  startup: { slug: "northwind", name: "Northwind", website_url: "https://northwind.example", pitch: "Notes for teams." },
};

describe("toOfferListItem", () => {
  it("maps the public API fields without inventing schedule or payment timing", () => {
    const result = toOfferListItem(offer);
    expect(result.offer).toMatchObject({
      startupName: "Northwind",
      pitch: "Notes for teams.",
      payCents: 35000,
      slotsLeft: 2,
      deliverables: [{ format: "Video · Post", quantity: 2 }],
      usageRights: "repost",
      status: "live",
    });
    expect(result.offer.paymentDays).toBeUndefined();
    expect(result.offer.deliverables[0]?.dueDate).toBeUndefined();
  });

  it("does not expose a full offer as open for applications", () => {
    expect(toOfferListItem({ ...offer, slots_filled: 3 }).offer.status).toBe("full");
  });
});
