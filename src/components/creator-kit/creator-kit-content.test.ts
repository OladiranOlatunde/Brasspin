import { describe, expect, it } from "vitest";
import { findMockOffer } from "@/components/offers/mock-offers";
import { creatorKitBlocks } from "./creator-kit-content";

const sample = findMockOffer("pocketbook-cli-review");

describe("creator kit blocks", () => {
  it("builds the nine required blocks from the offer and leaves absent fields explicit", () => {
    expect(sample).toBeDefined();
    const blocks = creatorKitBlocks(sample!.offer);
    expect(blocks.map(({ title }) => title)).toEqual([
      "Brief in 5 lines", "Angle cards", "Proof links", "Beat sheet", "X thread outline",
      "YouTube talking points", "Disclosure copy", "Link and promo code", "Suggested call to action",
    ]);
    expect(blocks.find(({ id }) => id === "brief")?.text.split("\n")).toHaveLength(5);
    expect(blocks.find(({ id }) => id === "angle")?.text).toContain("No founder-selected angle");
    expect(blocks.find(({ id }) => id === "proof")?.text).toContain("No Proof Vault links");
    expect(blocks.find(({ id }) => id === "disclosure")?.text).toContain("#ad");
    expect(blocks.find(({ id }) => id === "x-outline")?.text.split("\n")).toHaveLength(5);
    expect(blocks.find(({ id }) => id === "youtube")?.text.split("\n")).toHaveLength(6);
  });
});
