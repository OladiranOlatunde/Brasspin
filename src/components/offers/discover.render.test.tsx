import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OfferPage, { generateMetadata } from "@/app/(public)/offers/[slug]/page";
import OffersPage from "@/app/(public)/offers/page";
import PublicNotFound from "@/app/(public)/not-found";
import { BRAND } from "@/config/brand";
import { OffersLoading } from "./offers-loading";

beforeEach(() => vi.stubEnv("BOARD_ENABLED", "true"));
afterEach(() => vi.unstubAllEnvs());

vi.mock("next/navigation", () => ({
  usePathname: () => "/offers",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

async function board(params: Record<string, string | string[] | undefined> = {}): Promise<string> {
  return render(await OffersPage({ searchParams: Promise.resolve(params) }));
}

async function detail(slug: string): Promise<string> {
  return render(await OfferPage({ params: Promise.resolve({ slug }) }));
}

describe("board /offers", () => {
  it("shows the hero, the pay range from live offers, and sample-data notice", async () => {
    const html = await board();
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Get paid by startups that want you");
    expect(html).toContain("Offers pay $50.00 to $350.00");
    expect(html).toContain("Sample offers only");
  });

  it("lists live offers and the full one, never the ended one", async () => {
    const html = await board();
    expect(count(html, "<article")).toBe(6);
    expect(html).toContain("Northwind Notes");
    expect(html).toContain("Quillstack");
    expect(html).not.toContain("Ferrous AI");
    expect(html.indexOf("Brightleaf Habits")).toBeLessThan(html.indexOf("Quillstack"));
  });

  it("puts pay first on each card, with two decimals, and links through an underlined headline", async () => {
    const html = await board();
    expect(html).toContain('href="/offers/northwind-notes-launch-video"');
    expect(html).toContain(">.00</span>");
    expect(html).toContain("This offer is full");
    expect(html).toContain("underline");
  });

  it("has no ink primary button when nothing is filtered", async () => {
    expect(count(await board(), "text-on-primary")).toBe(0);
  });

  it("keeps the filters closed until one is active", async () => {
    const html = await board();
    expect(html).toContain("<details");
    expect(html).not.toContain("<details open");
    expect(count(html, "<form")).toBe(15);
  });

  it("filters from the URL and shows the active state", async () => {
    const html = await board({ pay: "low" });
    expect(count(html, "<article")).toBe(2);
    expect(html).toContain("Filters (1)");
    expect(html).toContain("<details open");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Clear filters");
  });

  it("carries the other filters in each chip's form so the URL stays shareable", async () => {
    const html = await board({ pay: "low", rights: "none" });
    expect(html).toContain('name="rights" value="none"');
    expect(html).toContain('name="pay" value="low"');
  });

  it("shows a typographic empty state with one action when nothing matches", async () => {
    const html = await board({ objective: "ugc_assets", pay: "high" });
    expect(html).toContain("Nothing matches yet");
    expect(html).toContain("Try fewer filters.");
    expect(count(html, "<article")).toBe(0);
    expect(count(html, "text-on-primary")).toBe(1);
  });

  it("ignores hostile or unknown parameters", async () => {
    const html = await board({ format: "<script>alert(1)</script>", pay: "huge", objective: ["x", "y"] });
    expect(html).not.toContain("<script>alert");
    expect(count(html, "<article")).toBe(6);
    expect(html).not.toContain("Filters (");
  });

  it("has a loading skeleton and no spinner", () => {
    const html = render(<OffersLoading />);
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("animate-spin");
  });
});

describe("offer page /offers/[slug]", () => {
  it("shows the deal for a live offer", async () => {
    const html = await detail("northwind-notes-launch-video");
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Northwind Notes");
    expect(html).toContain("The deal");
    expect(html).toContain("$350<span");
    expect(html).toContain("1 × Video, due Sat 19 Dec 2026");
    expect(html).toContain("How you get paid");
    expect(html).toContain("We don&#x27;t hold the money.");
    expect(html).toContain("3 of 3 spots left");
    expect(html).not.toContain("Offers that are open now");
  });

  it("shows the founder record as new, never a score or a zero count", async () => {
    const html = await detail("northwind-notes-launch-video");
    expect(html).toContain(`New to ${BRAND.name}`);
    expect(html).toContain("No completed deals yet. This is their first.");
    expect(html).not.toContain("0 deals");
  });

  it("says a full offer is full and offers open ones", async () => {
    const html = await detail("quillstack-editor-demo");
    expect(html).toContain("This offer is full");
    expect(html).toContain("0 of 1 spots left");
    expect(html).toContain("Offers that are open now");
    expect(count(html, "<article")).toBe(3);
  });

  it("says an ended offer has ended, and does not index it", async () => {
    const html = await detail("ferrous-ai-changelog-thread");
    expect(html).toContain("This offer has ended");
    expect(html).toContain("Offers that are open now");
    expect((await generateMetadata({ params: Promise.resolve({ slug: "ferrous-ai-changelog-thread" }) })).robots).toEqual({
      index: false,
    });
    expect((await generateMetadata({ params: Promise.resolve({ slug: "northwind-notes-launch-video" }) })).robots).toBeUndefined();
  });

  it("links back to the board", async () => {
    expect(await detail("tidepool-dashboard-walkthrough")).toContain('href="/offers"');
  });

  it("falls back to not-found for an unknown slug", async () => {
    await expect(detail("no-such-offer")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(await generateMetadata({ params: Promise.resolve({ slug: "no-such-offer" }) })).toEqual({});
  });

  it("offers a next step on the not-found page", () => {
    const html = render(<PublicNotFound />);
    expect(html).toContain("We couldn&#x27;t find that offer");
    expect(html).toContain('href="/offers"');
  });
});
