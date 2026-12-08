import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OfferPage, { generateMetadata } from "@/app/(public)/offers/[slug]/page";
import OffersPage from "@/app/(public)/offers/page";
import PublicNotFound from "@/app/(public)/not-found";
import { OffersLoading } from "./offers-loading";

beforeEach(() => vi.stubEnv("BOARD_ENABLED", "true"));
afterEach(() => vi.unstubAllEnvs());

vi.mock("@/components/offers/load-offer", async () => {
  const { findMockOffer } = await import("@/components/offers/mock-offers");
  return {
    loadOffer: async (slug: string) => {
      const found = findMockOffer(slug);
      return found ? { state: "ready", offer: found.offer } : { state: "missing" };
    },
  };
});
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
  it("shows an accessible loading state while live offers are fetched", async () => {
    const html = await board();
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain('aria-busy="true"');
  });

  it("does not render mock offer rows before the live request completes", async () => {
    expect(await board()).not.toContain("Northwind Notes");
  });

  it("keeps the loading state free of offer actions", async () => {
    expect(await board()).not.toContain("/apply");
  });

  it("has no ink primary button when nothing is filtered", async () => {
    expect(count(await board(), "text-on-primary")).toBe(0);
  });

  it("keeps the filters closed until one is active", async () => {
    const html = await board();
    expect(html).toContain("<details");
    expect(html).not.toContain("<details open");
    expect(count(html, "<form")).toBe(11);
  });

  it("keeps the loading skeleton while URL filters are applied", async () => {
    expect(await board({ pay: "low" })).toContain('aria-busy="true"');
  });

  it("carries the other filters in each chip's form so the URL stays shareable", async () => {
    const html = await board({ pay: "low", rights: "none" });
    expect(html).toContain('name="rights" value="none"');
    expect(html).toContain('name="pay" value="low"');
  });

  it("keeps the loading state for filters with no matching results", async () => {
    expect(await board({ objective: "ugc_assets", pay: "high" })).toContain('aria-busy="true"');
  });

  it("ignores hostile or unknown parameters", async () => {
    const html = await board({ format: "<script>alert(1)</script>", pay: "huge", objective: ["x", "y"] });
    expect(html).not.toContain("<script>alert");
    expect(count(html, "<article")).toBe(0);
    expect(html).not.toContain("Filters (");
  });

  it("has a loading skeleton and no spinner", () => {
    const html = render(<OffersLoading />);
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("animate-spin");
  });
});

describe("offer page /offers/[slug]", () => {
  it("is rendered on the server: one h1 and the offer in the first response", async () => {
    const html = await detail("northwind-notes-launch-video");
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Northwind Notes");
  });

  it("a full offer loads, with no apply link", async () => {
    const html = await detail("quillstack-editor-demo");
    expect(html).toContain("Quillstack");
    expect(html).not.toContain("/apply");
  });

  it("an ended offer loads but is not indexed; a live one is", async () => {
    expect(await detail("ferrous-ai-changelog-thread")).toContain("Ferrous");
    expect((await generateMetadata({ params: Promise.resolve({ slug: "ferrous-ai-changelog-thread" }) })).robots).toEqual({ index: false });
    expect((await generateMetadata({ params: Promise.resolve({ slug: "northwind-notes-launch-video" }) })).robots).toBeUndefined();
  });

  it("links back to the board", async () => {
    expect(await detail("tidepool-dashboard-walkthrough")).toContain('href="/offers"');
  });

  it("an unknown slug is a 404 and is not indexed", async () => {
    await expect(detail("no-such-offer")).rejects.toThrow();
    expect((await generateMetadata({ params: Promise.resolve({ slug: "no-such-offer" }) })).robots).toEqual({ index: false });
  });

  it("offers a next step on the not-found page", () => {
    const html = render(<PublicNotFound />);
    expect(html).toContain("We couldn&#x27;t find that offer");
    expect(html).toContain('href="/offers"');
  });
});
