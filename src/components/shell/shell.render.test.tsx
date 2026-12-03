import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(marketing)/page";
import MarketingLayout from "@/app/(marketing)/layout";
import { BRAND } from "@/config/brand";
import { AppShell } from "./app-shell";
import { FirstRunPage } from "./first-run-page";

vi.mock("next/navigation", () => ({ usePathname: () => "/founder/offers/new" }));

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

describe("marketing home", () => {
  const html = render(<HomePage />);

  it("renders the FES-001 hero with one h1 and one serif phrase", () => {
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Startups post the offer. Creators apply.");
    expect(count(html, "font-serif")).toBe(1);
  });

  it("has exactly one ink primary button", () => {
    expect(count(html, "text-on-primary")).toBe(1);
  });

  it("renders four FAQ items and no invented counters", () => {
    expect(count(html, "<details")).toBe(4);
    expect(html).not.toContain("spots left");
  });

  it("takes the product name from BRAND.name in the layout", () => {
    expect(render(<MarketingLayout>{null}</MarketingLayout>)).toContain(BRAND.name);
  });
});

describe("app shell", () => {
  it("renders the sidebar and the bottom tabs for a founder with the active tab marked", () => {
    const html = render(
      <AppShell role="founder">
        <p>content</p>
      </AppShell>,
    );
    expect(count(html, 'href="/founder/results"')).toBe(2);
    expect(count(html, 'aria-current="page"')).toBe(2);
    expect(html).toContain('id="main"');
    expect(html).toContain("content");
  });

  it("renders the creator tabs", () => {
    const html = render(<AppShell role="creator">{null}</AppShell>);
    expect(html).toContain("Earnings");
    expect(html).not.toContain("Results");
  });
});

describe("first-run page", () => {
  it("shows a reason, a promise and one action", () => {
    const html = render(
      <FirstRunPage title="Offers" empty={{ title: "Post", body: "Why" }} action={{ href: "/x", label: "Go" }} />,
    );
    expect(html).toContain("<h1");
    expect(html).toContain('href="/x"');
    expect(count(html, "<a ")).toBe(1);
  });
});
