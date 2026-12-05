import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import CreatorDealsPage from "@/app/(app)/creator/deals/page";

vi.mock("next/navigation", () => ({ usePathname: () => "/creator/deals" }));

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

async function deals(sample?: string): Promise<string> {
  return render(await CreatorDealsPage({ searchParams: Promise.resolve(sample ? { sample } : {}) }));
}

describe("creator dashboard", () => {
  it("busy (default): the money task leads with one ink button, then the quiet list, then every row", async () => {
    const html = await deals();
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Confirm Tidepool Analytics paid you");
    expect(html).toContain("$200.00 was marked paid. Confirm once it reaches you, or say if it hasn&#x27;t.");
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain("Also on your list");
    expect(html).toContain("Confirm the terms with Lumen Forms");
    expect(html).toContain("Lumen Forms agreed to these terms by publishing the offer. Confirm within 72 hours to start.");
    expect(html).not.toContain("both of you");
    expect(html).toContain("Deliver for Pocketbook");
    expect(html.indexOf("Confirm Tidepool Analytics paid you")).toBeLessThan(html.indexOf("Also on your list"));
    expect(html).toContain("Sample data only. None of this is real.");
  });

  it("lists what waits on the creator first, then the rest newest first", async () => {
    const html = await deals("busy");
    const list = html.slice(html.indexOf('<ul class="flex flex-col gap-3">'));
    const order = [
      "Tidepool Analytics",
      "Lumen Forms",
      "Pocketbook",
      "Brightleaf Habits",
      "Quillstack",
      "Ferrous AI",
      "Northwind Notes",
      "Fieldnote",
    ].map((name) => list.indexOf(name));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("says who has the next move, shows deadlines, and words each state without a rejection word", async () => {
    const html = await deals("busy");
    expect(html).toContain("Waiting on you");
    expect(html).toContain("Waiting on Brightleaf Habits");
    expect(html).toContain("Due Sat 5 Dec 2026");
    for (const label of ["Marked paid", "Awaiting confirmation", "In progress", "Applied", "Not this time", "Closed with no reply", "Completed", "Terms not confirmed in time"]) {
      expect(html).toContain(label);
    }
    expect(html).not.toMatch(/Declined|Rejected|Unsuccessful/);
  });

  it("uses a status colour only on money marked paid, with an icon and a label", async () => {
    const html = await deals("busy");
    expect(count(html, "bg-provisional-tint")).toBe(1);
    expect(html).toContain("<svg");
    expect(html).not.toContain("bg-disputed-tint");
    expect(html).not.toContain("bg-verified-tint");
  });

  it("shows every amount with two decimals", async () => {
    const html = await deals("busy");
    expect(count(html, ">.00</span>")).toBeGreaterThanOrEqual(8);
  });

  it("waiting: nothing needs the creator and the card says where the application is, with no ink button", async () => {
    const html = await deals("waiting");
    expect(html).toContain("Nothing needs you");
    expect(html).toContain("Your application is with Brightleaf Habits. We&#x27;ll tell you when they reply.");
    expect(count(html, "text-on-primary")).toBe(0);
    expect(html).not.toContain("Also on your list");
  });

  it("quiet: nothing needs the creator and offers the next useful action", async () => {
    const html = await deals("quiet");
    expect(html).toContain("Nothing needs you");
    expect(html).toContain("Browse offers to find your next one.");
    expect(count(html, "<li")).toBe(2);
    expect(count(html, "text-on-primary")).toBe(0);
    expect(html).toContain('href="/offers"');
  });

  it("first: shows the first-run empty state with one action and no invented rows", async () => {
    const html = await deals("first");
    expect(html).toContain("No deals yet");
    expect(html).toContain('href="/offers"');
    expect(count(html, "text-on-primary")).toBe(1);
    expect(count(html, "<li")).toBe(0);
    expect(html).not.toContain("Nothing needs you");
  });

  it("error: fails so the segment's error screen shows", async () => {
    await expect(deals("error")).rejects.toThrow("Sample error");
  });

  it("ignores a hostile sample value", async () => {
    const html = await deals("<script>alert(1)</script>");
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("Confirm Tidepool Analytics paid you");
  });
});
