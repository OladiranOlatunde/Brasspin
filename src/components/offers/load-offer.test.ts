import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const read = vi.fn();
vi.mock("@/server/offers/runtime", () => ({ withOfferHandlers: (run: (handlers: unknown) => Promise<Response>) => run({ read }) }));

import { loadOffer } from "./load-offer";

const row = (over: Record<string, unknown> = {}) => ({
  id: "o1", slug: "northwind", status: "live", title: "One launch video", objective: "signups", deliverable_type: "sponsored_distribution",
  content_formats: ["Video"], target_regions: [], target_languages: [],
  usage_rights: { organic_repost: false, paid_ads_days: 0, spark_code: false, cross_post: false, collab_post: false },
  audience_problem: "a", must_show: "b", no_go: "c", terms: { baseCents: 35000, deliverablesTotal: 1 }, slots_total: 3, slots_filled: 1,
  created_at: "2026-12-01T00:00:00.000Z", startup: { slug: "nw", name: "Northwind Notes", website_url: "https://example.com", pitch: "Notes" }, ...over,
});
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(() => vi.resetAllMocks());

describe("loadOffer (GET /api/v1/offers/{slug}, on the server)", () => {
  it("maps a live offer, with its pay in integer cents", async () => {
    read.mockResolvedValue(answer(200, row()));
    const result = await loadOffer("northwind");
    expect(result).toMatchObject({ state: "ready", offer: { slug: "northwind", startupName: "Northwind Notes", payCents: 35000, status: "live", slotsLeft: 2 } });
  });

  it("an ended offer maps to 'ended', so the page can say noindex; a filled one is 'full'", async () => {
    read.mockResolvedValue(answer(200, row({ status: "ended" })));
    expect(await loadOffer("northwind")).toMatchObject({ offer: { status: "ended" } });
    read.mockResolvedValue(answer(200, row({ status: "filled", slots_filled: 3 })));
    expect(await loadOffer("northwind")).toMatchObject({ offer: { status: "full" } });
  });

  it("404 is missing; a failing server or a malformed reply is an error, never a made-up offer", async () => {
    read.mockResolvedValue(answer(404, { error: { code: "not_found" } }));
    expect(await loadOffer("x")).toEqual({ state: "missing" });
    read.mockResolvedValue(answer(500, null));
    expect(await loadOffer("x")).toEqual({ state: "error" });
    read.mockResolvedValue(answer(200, { slug: "x" }));
    expect(await loadOffer("x")).toEqual({ state: "error" });
    read.mockRejectedValue(new Error("db down"));
    expect(await loadOffer("x")).toEqual({ state: "error" });
  });
});
