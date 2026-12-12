import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.fn();
vi.mock("@/components/offers/load-offer", () => ({ loadOffer: (slug: string) => load(slug) }));
const board = vi.fn();
vi.mock("@/config/feature-flags", () => ({ isFeatureEnabled: () => board() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import OfferPage, { generateMetadata } from "./page";

const offer = (status: "live" | "full" | "ended") => ({
  slug: "northwind", startupName: "Northwind Notes", pitch: "Notes", payCents: 35000, slotsTotal: 3, slotsLeft: status === "live" ? 2 : 0,
  objective: "signups", deliverableType: "sponsored_distribution", deliverables: [{ format: "Video", quantity: 1 }], usageRights: "none",
  audienceProblem: "a", mustShow: "b", mustAvoid: "c", paymentDays: 7, status,
});
const params = Promise.resolve({ slug: "northwind" });

beforeEach(() => {
  vi.resetAllMocks();
  board.mockReturnValue(true);
});

describe("the offer page's robots tag comes from the server read", () => {
  it("an ended offer is noindex in the metadata", async () => {
    load.mockResolvedValue({ state: "ready", offer: offer("ended") });
    expect((await generateMetadata({ params })).robots).toEqual({ index: false });
  });

  it("a live or filled offer is indexable, with the startup as its title", async () => {
    for (const status of ["live", "full"] as const) {
      load.mockResolvedValue({ state: "ready", offer: offer(status) });
      expect(await generateMetadata({ params })).toEqual({ title: "Northwind Notes" });
    }
  });

  it("a missing offer or a failed read is noindex, never indexed as an empty page", async () => {
    load.mockResolvedValue({ state: "missing" });
    expect((await generateMetadata({ params })).robots).toEqual({ index: false });
    load.mockResolvedValue({ state: "error" });
    expect((await generateMetadata({ params })).robots).toEqual({ index: false });
  });

  it("with the board off the page makes no read and adds no metadata", async () => {
    board.mockReturnValue(false);
    expect(await generateMetadata({ params })).toEqual({});
    expect(load).not.toHaveBeenCalled();
    await expect(OfferPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("the offer page body is rendered on the server", () => {
  it("a live offer's first response holds the offer and the apply link", async () => {
    load.mockResolvedValue({ state: "ready", offer: offer("live") });
    const out = renderToStaticMarkup(await OfferPage({ params }));
    expect(out).toContain("Northwind Notes");
    expect(out).toContain('href="/offers/northwind/apply"');
  });

  it("an ended offer loads with no apply link", async () => {
    load.mockResolvedValue({ state: "ready", offer: offer("ended") });
    expect(renderToStaticMarkup(await OfferPage({ params }))).not.toContain("/apply");
  });

  it("a missing offer is a 404", async () => {
    load.mockResolvedValue({ state: "missing" });
    await expect(OfferPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("a failed read says so and offers Try again", async () => {
    load.mockResolvedValue({ state: "error" });
    const out = renderToStaticMarkup(await OfferPage({ params }));
    expect(out).toContain("Offer unavailable");
    expect(out).toContain("Try again");
  });
});
