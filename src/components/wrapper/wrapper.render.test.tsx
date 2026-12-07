import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import WrapperPreviewPage, { generateMetadata } from "@/app/preview/wrapper/[state]/page";
import { BRAND } from "@/config/brand";
import { findMockWrapper, MOCK_WRAPPERS } from "./mock-wrapper";
import { wrapperMetadata } from "./wrapper-metadata";
import type { PublishedWrapper } from "./wrapper-types";
import { WrapperView } from "./wrapper-view";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

const published = MOCK_WRAPPERS.published as PublishedWrapper;

afterEach(() => vi.unstubAllEnvs());

describe("published link page", () => {
  const html = render(<WrapperView data={published} />);

  it("follows the PRD 7.4.2 order, in one column with one h1", () => {
    expect(count(html, "<h1")).toBe(1);
    const order = [
      "Dana Okoye",
      "I stopped losing decisions after calls.",
      "turns a meeting recording into a short list of actions.",
      "Play demo",
      "DANA20",
      'href="/try/dana-northwind-notes/go"',
      "Paid partnership between",
      "Powered by",
    ].map((text) => html.indexOf(text));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain("max-w-link");
  });

  it("shows the creator, a verification label with an icon, and the paid-partnership tag and disclosure", () => {
    expect(html).toContain("Verified · YouTube");
    expect(html).toContain("<svg");
    expect(html).toContain("Paid partnership");
    expect(html).toContain("Paid partnership between Dana Okoye and Northwind Notes.");
  });

  it("has one ink button, and it is a real link through the click-token redirect, never the destination", () => {
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain('<a href="/try/dana-northwind-notes/go"');
    expect(html).toContain("Try it");
    expect(html).not.toMatch(/href="https?:/);
  });

  it("shows the code with a copy button and the offer text", () => {
    expect(html).toContain("DANA20");
    expect(html).toContain("Copy");
    expect(html).toContain("20% off for 3 months");
  });

  it("loads nothing from another host and runs no script before play", () => {
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("youtube");
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/(?:src|href)="https?:/);
    expect(html).not.toContain("<img");
  });

  it("links the footer to the board with its code and offers a report form", () => {
    expect(html).toContain(`Powered by ${BRAND.name}`);
    expect(html).toContain('href="/offers?ref=wrapper_dana-northwind-notes"');
    expect(html).toContain("Report this page");
    expect(html).toContain('method="post"');
    expect(html).toContain('action="/try/dana-northwind-notes/report"');
  });

  it("shows the Sample ribbon only on a preview", () => {
    expect(html).toContain("Sample");
    expect(render(<WrapperView data={{ ...published, preview: false }} />)).not.toContain("It records nothing.");
  });

  it("keeps the disclosure and the footer when there is no demo and no code", () => {
    const bare = render(<WrapperView data={MOCK_WRAPPERS["no-code-no-demo"]} />);
    expect(bare).not.toContain("Play demo");
    expect(bare).not.toContain("DANA20");
    expect(bare).toContain("Paid partnership between");
    expect(bare).toContain("Powered by");
  });
});

describe("variants", () => {
  it("self-reported creators are labelled so, with an icon", () => {
    const html = render(<WrapperView data={MOCK_WRAPPERS["self-reported"]} />);
    expect(html).toContain("Self-reported");
    expect(html).not.toContain("Verified");
  });

  it("shows at most three screenshots and only from our own origin", () => {
    const images = [
      { src: "/s/1.png", alt: "one" },
      { src: "https://cdn.example/2.png", alt: "two" },
      { src: "/s/3.png", alt: "three" },
      { src: "/s/4.png", alt: "four" },
      { src: "/s/5.png", alt: "five" },
    ];
    const html = render(<WrapperView data={{ ...published, demo: { kind: "screenshots", images } }} />);
    expect(count(html, "<img")).toBe(3);
    expect(html).not.toContain("cdn.example");
    expect(html).toContain('alt="one"');
    expect(html).toContain('alt="four"');
    expect(html).not.toContain('alt="five"');
  });

  it("ignores a third-party poster and avatar", () => {
    const html = render(
      <WrapperView
        data={{
          ...published,
          creator: { ...published.creator, avatarSrc: "https://cdn.example/a.png" },
          demo: { kind: "video", posterSrc: "https://i.ytimg.com/p.jpg", embedUrl: "https://www.loom.com/embed/x" },
        }}
      />,
    );
    expect(html).not.toContain("<img");
    expect(html).not.toContain("ytimg");
  });

  it("when the destination is unreachable (EC-36), still shows the page and says so, with no way through", () => {
    const html = render(<WrapperView data={MOCK_WRAPPERS.unavailable} />);
    expect(html).toContain("I stopped losing decisions after calls.");
    expect(html).toContain("Temporarily unavailable");
    expect(html).not.toContain("/go");
    expect(html).toContain('disabled=""');
  });

  it("escapes anything a creator typed", () => {
    const html = render(<WrapperView data={{ ...published, hook: "<img src=x onerror=alert(1)>" }} />);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img");
  });
});

describe("states", () => {
  it("ended: says so and offers the founder's site, safely", () => {
    const html = render(<WrapperView data={MOCK_WRAPPERS.ended} />);
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("This offer has ended");
    expect(html).toContain("The partnership with Northwind Notes is over, but you can still visit their site.");
    expect(html).toContain("Visit Northwind Notes");
    expect(html).toContain('href="https://northwind.example"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  it("paused: says check back later and still offers the founder's site", () => {
    const html = render(<WrapperView data={MOCK_WRAPPERS.paused} />);
    expect(html).toContain("This page is paused");
    expect(html).toContain("Please check back later.");
    expect(html).toContain("Visit Northwind Notes");
  });

  it("revoked: says the offer is no longer active", () => {
    const html = render(<WrapperView data={MOCK_WRAPPERS.revoked} />);
    expect(html).toContain("This offer is no longer active");
    expect(html).toContain("The partnership with Northwind Notes has ended.");
  });

  it("unknown: a calm message with a way to the board (while it is open), and nothing is attributed", () => {
    vi.stubEnv("BOARD_ENABLED", "true");
    const html = render(<WrapperView data={MOCK_WRAPPERS.unknown} />);
    expect(html).toContain("We couldn&#x27;t find that page");
    expect(html).toContain('href="/offers"');
    expect(html).not.toContain("ref=wrapper_");
    expect(html).not.toContain("404");
  });

  it("never links an unsafe founder site", () => {
    for (const homeUrl of ["javascript:alert(1)", "http://northwind.example", "https://user:pw@northwind.example", null]) {
      const html = render(<WrapperView data={{ state: "ended", code: "x", startup: { name: "N", homeUrl } }} />);
      expect(html).not.toContain("Visit N");
      expect(html).not.toContain("javascript:");
    }
  });
});

describe("metadata", () => {
  it("never indexes a link page, in any state", () => {
    for (const data of Object.values(MOCK_WRAPPERS)) {
      expect(wrapperMetadata(data).robots).toEqual({ index: false, follow: false });
      expect(wrapperMetadata(data).referrer).toBe("no-referrer");
    }
  });

  it("gives a shared link a title, description and an image only when the image is ours", () => {
    const withImage = wrapperMetadata({ ...published, ogImageSrc: "/og/dana.png" });
    expect(withImage.title).toBe("I stopped losing decisions after calls.");
    expect(withImage.openGraph?.images).toEqual([{ url: "/og/dana.png" }]);
    expect(wrapperMetadata({ ...published, ogImageSrc: "https://cdn.example/x.png" }).openGraph?.images).toBeUndefined();
    expect(wrapperMetadata(published).openGraph?.images).toBeUndefined();
  });
});

describe("preview route", () => {
  const params = (state: string) => ({ params: Promise.resolve({ state }) });

  it("renders a sample state in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(render(await WrapperPreviewPage(params("ended")))).toContain("This offer has ended");
    expect((await generateMetadata(params("published"))).robots).toEqual({ index: false, follow: false });
  });

  it("does not exist in production, or for an unknown state", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(WrapperPreviewPage(params("ended"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect((await generateMetadata(params("ended"))).robots).toEqual({ index: false, follow: false });
    vi.stubEnv("NODE_ENV", "development");
    await expect(WrapperPreviewPage(params("nope"))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(WrapperPreviewPage(params("constructor"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect((await generateMetadata(params("nope"))).robots).toEqual({ index: false, follow: false });
    expect(findMockWrapper("__proto__")).toBeNull();
  });
});

describe("privacy and performance guard (PRD 7.4.2, AGENTS.md section 5)", () => {
  const files = ["wrapper-view.tsx", "demo-player.tsx", "report-sheet.tsx", "wrapper-links.ts"].map((name) =>
    readFileSync(join(process.cwd(), "src", "components", "wrapper", name), "utf8"),
  );

  it.each([
    ["sets or reads cookies", /document\.cookie|Set-Cookie|cookies\(\)/i],
    ["uses browser storage", /localStorage|sessionStorage|indexedDB/],
    ["makes a network call of its own", /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/],
    ["inlines a script", /<script|dangerouslySetInnerHTML/],
    ["hard-codes a third-party URL", /https?:\/\/(?!www\.youtube-nocookie\.com|www\.loom\.com)[a-z]/i],
  ])("the page components never %s", (_name, pattern) => {
    for (const source of files) expect(source).not.toMatch(pattern);
  });
});
