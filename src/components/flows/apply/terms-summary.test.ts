import { describe, expect, it } from "vitest";
import { findMockOffer } from "@/components/offers/mock-offers";
import type { OfferView } from "@/components/offers/offer-types";
import { termsParagraph } from "./terms-summary";

function offer(slug: string): OfferView {
  const found = findMockOffer(slug);
  if (!found) throw new Error(`missing sample offer ${slug}`);
  return found.offer;
}

describe("termsParagraph", () => {
  it("restates pay, deliverables with dates, usage rights and payment timing", () => {
    expect(termsParagraph(offer("northwind-notes-launch-video"))).toBe(
      "Northwind Notes pays you $350.00 for 1 × Video, due Sat 19 Dec 2026. They don't get usage rights. They pay you directly, 7 days after the statement.",
    );
  });

  it("lists every deliverable and the repost right", () => {
    const text = termsParagraph(offer("tidepool-dashboard-walkthrough"));
    expect(text).toContain("$200.00");
    expect(text).toContain("1 × Video, due Tue 22 Dec 2026; 1 × Post, due Tue 29 Dec 2026");
    expect(text).toContain("They can repost your content.");
  });

  it("is deterministic for the same offer", () => {
    const o = offer("pocketbook-cli-review");
    expect(termsParagraph(o)).toBe(termsParagraph(o));
  });

  it("drops the pay clause when the offer has no pay, and never prints a blank rights clause", () => {
    const base = offer("northwind-notes-launch-video");
    const text = termsParagraph({ ...base, payCents: null, usageRights: null });
    expect(text).not.toContain("$");
    expect(text).not.toMatch(/\s{2,}/);
    expect(text.startsWith("Northwind Notes asks for")).toBe(true);
  });
});
