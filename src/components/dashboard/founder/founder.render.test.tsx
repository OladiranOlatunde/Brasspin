import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import FounderDealsPage from "@/app/(app)/founder/deals/page";
import FounderOffersPage from "@/app/(app)/founder/offers/page";

vi.mock("next/navigation", () => ({ usePathname: () => "/founder/offers" }));

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

async function offers(sample?: string): Promise<string> {
  return render(await FounderOffersPage({ searchParams: Promise.resolve(sample ? { sample } : {}) }));
}

async function deals(sample?: string): Promise<string> {
  return render(await FounderDealsPage({ searchParams: Promise.resolve(sample ? { sample } : {}) }));
}

describe("founder offers dashboard", () => {
  it("busy (default): the money task leads, one ink button, then the quiet list, then the offers", async () => {
    const html = await offers();
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Pay Mei Tanaka and mark it paid");
    expect(html).toContain("$350.00 is due to Mei Tanaka. You pay them directly, then mark it paid here.");
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain("Also on your list");
    expect(html).toContain("2 new applications");
    expect(html).toContain("Finish your offer");
    expect(html.indexOf("Pay Mei Tanaka")).toBeLessThan(html.indexOf("Also on your list"));
    expect(html.indexOf("Also on your list")).toBeLessThan(html.indexOf("Your offers"));
    expect(html).toContain("Sample data only. None of this is real.");
  });

  it("lists every offer with its state, pay with two decimals, spots and end date", async () => {
    const html = await offers("busy");
    for (const text of ["Live", "Draft", "Ended", "1 of 3 spots left", "Listed until Wed 30 Dec 2026", "$350", "$200", "$150"]) {
      expect(html).toContain(text);
    }
    expect(html).toContain(">.00</span>");
    expect(count(html, "underline")).toBeGreaterThan(3);
    expect(html).not.toContain("0 deals");
  });

  it("keeps the post action as a secondary button so the card owns the ink", async () => {
    const html = await offers("busy");
    expect(html).toContain("Post an offer");
    expect(html).toContain('href="/founder/offers/new"');
    expect(count(html, "text-on-primary")).toBe(1);
  });

  it("waiting: asks the founder to share the offer, and says an email is coming", async () => {
    const html = await offers("waiting");
    expect(html).toContain("Share your offer");
    expect(html).toContain("We&#x27;ll email you when someone applies.");
    expect(html).not.toContain("Also on your list");
  });

  it("quiet: says nothing needs the founder, with no ink button", async () => {
    const html = await offers("quiet");
    expect(html).toContain("Nothing needs you");
    expect(html).toContain("Your offers have 2 spots left.");
    expect(count(html, "text-on-primary")).toBe(0);
  });

  it("first: shows the first-run empty state with one action", async () => {
    const html = await offers("first");
    expect(html).toContain("Post your first offer");
    expect(html).toContain('href="/founder/offers/new"');
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).not.toContain("Nothing needs you");
  });

  it("error: fails so the segment's error screen shows", async () => {
    await expect(offers("error")).rejects.toThrow("Sample error");
  });

  it("ignores a hostile sample value", async () => {
    const html = await offers("<script>alert(1)</script>");
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("Pay Mei Tanaka");
  });
});

describe("founder deals", () => {
  it("busy: what waits on the founder comes first", async () => {
    const html = await deals("busy");
    const order = ["Mei Tanaka", "Ada Quill", "Ben Ortega", "Sam Okoye", "Priya Nair", "Luis Park", "Jo Reyes"].map((name) =>
      html.indexOf(name),
    );
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("says who has the next move and shows deadlines", async () => {
    const html = await deals("busy");
    expect(html).toContain("Waiting on you");
    expect(html).toContain("Waiting on Sam Okoye");
    expect(html).toContain("Awaiting confirmation");
    expect(html).toContain("Due Sat 5 Dec 2026");
    expect(html).toContain("Statement issued");
    expect(html).toContain("Applied");
  });

  it("uses a status colour only on the dispute, with icon and label", async () => {
    const html = await deals("busy");
    expect(count(html, "bg-disputed-tint")).toBe(1);
    expect(html).toContain("Disputed");
    expect(html).not.toContain("bg-verified-tint");
    expect(count(html, "text-on-primary")).toBe(0);
  });

  it.each(["waiting", "first"])("%s: the empty state explains and does not invent rows", async (sample) => {
    const html = await deals(sample);
    expect(html).toContain("No applications yet");
    expect(count(html, "<li")).toBe(0);
  });

  it("quiet: lists the two finished or measuring rows", async () => {
    const html = await deals("quiet");
    expect(count(html, "<li")).toBe(2);
    expect(html).toContain("Measuring");
    expect(html).toContain("Completed");
  });

  it("error: fails so the segment's error screen shows", async () => {
    await expect(deals("error")).rejects.toThrow("Sample error");
  });
});
