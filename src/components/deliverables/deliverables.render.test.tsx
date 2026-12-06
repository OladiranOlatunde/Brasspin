import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import DeliverablesPage from "@/app/(app)/creator/deals/[dealId]/deliverables/page";
import DeliverablePage from "@/app/(flow)/creator/deals/[dealId]/deliverables/[n]/page";
import EvidencePage from "@/app/(flow)/creator/deals/[dealId]/deliverables/[n]/evidence/page";
import { DELIVERABLE_STATES, type Deliverable, type LoggedPost } from "./deliverable-types";
import { EvidencePanel } from "./evidence-panel";

vi.mock("next/navigation", () => ({
  usePathname: () => "/creator/deals",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

async function list(search: Record<string, string> = {}, dealId = "sample"): Promise<string> {
  return render(await DeliverablesPage({ params: Promise.resolve({ dealId }), searchParams: Promise.resolve(search) }));
}

async function screen(n: string, search: Record<string, string> = {}, dealId = "sample"): Promise<string> {
  return render(await DeliverablePage({ params: Promise.resolve({ dealId, n }), searchParams: Promise.resolve(search) }));
}

async function evidence(n: string, dealId = "sample"): Promise<string> {
  return render(await EvidencePage({ params: Promise.resolve({ dealId, n }) }));
}

describe("deliverables list", () => {
  it("leads with the numbers the creator must report, with one ink button, then the quiet list and every deliverable", async () => {
    const html = await list();
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Add your numbers for Video 13");
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain("Also on your list");
    expect(html.indexOf("Add your numbers for Video 13")).toBeLessThan(html.indexOf("Also on your list"));
    expect(count(html, ">What to deliver<")).toBe(15);
  });

  it("shows every deliverable state, each with a label", async () => {
    const html = await list();
    for (const label of ["To do", "Draft sent", "Changes requested", "Draft approved", "Posted", "Approved", "Fix requested", "Not approved", "Lapsed"]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(DELIVERABLE_STATES).toHaveLength(9);
  });

  it("says who the creator is waiting on, and gives each open deliverable a secondary action", async () => {
    const html = await list();
    expect(html).toContain("Waiting on Pocketbook");
    expect(html).toContain("Share your draft");
    expect(html).toContain("Add your post link");
    expect(html).toContain("Resubmit your post");
    expect(html).toContain("Add your numbers");
    expect(html).toContain("Due Sat 5 Dec 2026");
  });

  it("shows what to deliver for each: must show, must avoid, disclosure and the tracking link", async () => {
    const html = await list();
    expect(html).toContain("Must show");
    expect(html).toContain("Must avoid");
    expect(html).toContain("Your post must say it&#x27;s paid.");
    expect(html).toContain("/try/dana-pocketbook");
  });

  it("falls back to not-found for an unknown deal, and fails for the error sample", async () => {
    await expect(list({}, "nope")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(list({ sample: "error" })).rejects.toThrow("Sample error");
  });
});

describe("one deliverable", () => {
  it("1 (to do, no draft needed): the post form, with only the platforms the offer lists and the disclosure tick", async () => {
    const html = await screen("1");
    expect(html).toContain("Add your post link");
    expect(html).toContain("Post link");
    for (const name of ["YouTube", "TikTok", "Instagram", ">X<"]) expect(html).toContain(name);
    expect(html).not.toContain("Another site");
    expect(html).toContain("My post clearly discloses this is paid (e.g. #ad)");
    expect(html).toContain("This offer accepts YouTube, TikTok, Instagram or X.");
    expect(html).toContain("Log my post");
    expect(count(html, "text-on-primary")).toBe(1);
  });

  it("2 (to do, draft needed): the draft form, not the post form", async () => {
    const html = await screen("2");
    expect(html).toContain("Share your draft");
    expect(html).toContain("Draft link");
    expect(html).toContain("Send draft");
    expect(html).not.toContain("Post link");
  });

  it("3 (draft sent): waiting on the founder, with the draft link and no form", async () => {
    const html = await screen("3");
    expect(html).toContain("Waiting on Pocketbook to review your draft.");
    expect(html).toContain("https://www.loom.com/share/sample03");
    expect(html).not.toContain("<form");
  });

  it("4 (changes requested): the founder's note above the draft form", async () => {
    const html = await screen("4");
    expect(html).toContain("Pocketbook asked for changes");
    expect(html).toContain("Show the install step earlier, before the first result.");
    expect(html).toContain("Send draft");
  });

  it("5 (draft approved): the post form", async () => {
    expect(await screen("5")).toContain("Log my post");
  });

  it("6 (posted): when it approves itself, how long it is measured, the posts, and the cross-post and numbers links", async () => {
    const html = await screen("6");
    expect(html).toContain("Waiting on Pocketbook. If they do nothing by Fri 4 Dec 2026, it&#x27;s approved on its own.");
    expect(html).toContain("Measuring until Tue 15 Dec 2026");
    expect(html).toContain("https://www.youtube.com/watch?v=sample06");
    expect(html).toContain("YouTube · Tue 1 Dec 2026");
    expect(html).toContain('href="/creator/deals/sample/deliverables/6?post=cross"');
    expect(html).toContain('href="/creator/deals/sample/deliverables/6/evidence"');
    expect(html).not.toContain("<form");
  });

  it("6 with ?post=cross: the form for another platform", async () => {
    const html = await screen("6", { post: "cross" });
    expect(html).toContain("Add a post on another platform");
    expect(html).toContain("Add this post");
  });

  it("ignores ?post=cross where no post exists yet", async () => {
    expect(await screen("1", { post: "cross" })).toContain("Log my post");
  });

  it("7 (fix requested): the founder's note, the deadline, and the post form to resubmit", async () => {
    const html = await screen("7");
    expect(html).toContain("Pocketbook asked for one fix");
    expect(html).toContain("The disclosure isn&#x27;t visible in the first three seconds.");
    expect(html).toContain("Resubmit by Sat 5 Dec 2026, or this deliverable is marked not approved.");
    expect(html).toContain("Log my post");
  });

  it("8 (approved): says it counts, with the link to its numbers", async () => {
    const html = await screen("8");
    expect(html).toContain("Approved. This deliverable counts toward your statement.");
    expect(html).toContain('href="/creator/deals/sample/deliverables/8/evidence"');
  });

  it("9 (not approved) and 10 (lapsed): say so plainly, without a rejection tone, and offer no form", async () => {
    const rejected = await screen("9");
    expect(rejected).toContain("This deliverable wasn&#x27;t approved, so it isn&#x27;t paid.");
    expect(rejected).toContain("prorated by the deliverables that are approved");
    const lapsed = await screen("10");
    expect(lapsed).toContain("This deliverable lapsed because it wasn&#x27;t delivered in time.");
    for (const html of [rejected, lapsed]) expect(html).not.toContain("<form");
  });

  it("falls back to not-found for an unknown or malformed deliverable", async () => {
    await expect(screen("99")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(screen("1; drop")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(screen("1", {}, "other")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("evidence", () => {
  it("6 (still measuring): says when the numbers appear", async () => {
    const html = await evidence("6");
    expect(html).toContain("Your numbers for Video 6");
    expect(html).toContain("We measure until Tue 15 Dec 2026. Numbers appear here when the window ends.");
    expect(html).not.toContain("<form");
  });

  it("11 (a YouTube post with a live verdict): says live and when it was checked, claims no view count", async () => {
    const html = await evidence("11");
    expect(html).toContain("Live on YouTube, checked Tue 1 Dec 2026");
    expect(html).toContain("bg-verified-tint");
    expect(html).not.toMatch(/\d views/);
    expect(html).not.toContain("Verified by YouTube");
    expect(html).not.toContain("<form");
  });

  it("12 (the API is failing): says it keeps trying every hour for 24 hours, and offers no form yet", async () => {
    const html = await evidence("12");
    expect(html).toContain("We&#x27;ll keep trying every hour for 24 hours.");
    expect(html).not.toContain("<form");
  });

  it("13 (the retries are over): lets the creator add their own numbers", async () => {
    const html = await evidence("13");
    expect(html).toContain("You can add your own numbers instead.");
    expect(html).toContain("Send numbers");
    expect(html).toContain("Reported by creator");
  });

  it("8 (another platform): asks for views and up to five screenshots, with the limits", async () => {
    const html = await evidence("8");
    expect(html).toContain("TikTok doesn&#x27;t share views with us. Enter yours and add up to 5 screenshots.");
    expect(html).toContain("Views");
    expect(html).toContain('type="file"');
    expect(html).toContain('accept="image/png,image/jpeg,image/webp"');
    expect(html).toContain("Optional. Up to 5. PNG, JPEG or WebP, 5 MB each.");
    expect(count(html, "text-on-primary")).toBe(1);
  });

  it("14 (not publicly visible): says why and still asks for evidence", async () => {
    const html = await evidence("14");
    expect(html).toContain("This video isn&#x27;t publicly visible, so we can&#x27;t read it.");
    expect(html).toContain("Send numbers");
  });

  it("15 (sent): the creator-reported number with its label, how many screenshots, and the founder's three days", async () => {
    const html = await evidence("15");
    expect(html).toContain("4,200 views");
    expect(html).toContain("Reported by creator");
    expect(html).not.toContain("bg-verified-tint");
    expect(html).toContain("2 of 5 screenshots sent");
    expect(html).toContain("Pocketbook has 3 days to accept or exclude them.");
    expect(html).toContain("your statement is issued without them");
  });

  it("is not found for a deliverable with no post, or an unknown one", async () => {
    await expect(evidence("1")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(evidence("99")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("evidence label by platform (founder decision 3)", () => {
  const base = { n: 1, format: "Video", dueOn: "2026-12-01", mustShow: "", mustAvoid: "", disclosureRequired: true, requireDraft: false, platformsAllowed: ["youtube", "tiktok"], trackingCode: "x", state: "approved", evidence: { state: "api_verified", views: 99999 } } as const;
  const html = (post: LoggedPost) =>
    render(<EvidencePanel dealId="d" startupName="Pocketbook" deliverable={{ ...base, posts: [post] } as unknown as Deliverable} />);

  it("a TikTok post is Reported by creator: never Live on YouTube, never Verified by YouTube, never a view count", () => {
    const out = html({ url: "https://tiktok.com/x", platform: "tiktok", postedOn: "2026-11-20", liveCheck: { status: "live", checkedOn: "2026-12-01" } });
    expect(out).toContain("Reported by creator");
    expect(out).not.toContain("Live on YouTube");
    expect(out).not.toContain("Verified by YouTube");
    expect(out).not.toContain("99,999");
  });

  it("a YouTube post that is not live, or has no verdict yet, is Reported by creator", () => {
    for (const liveCheck of [{ status: "not_live", checkedOn: "2026-12-01" }, { status: "unknown", checkedOn: "2026-12-01" }, undefined] as const) {
      const out = html({ url: "https://youtube.com/watch?v=a", platform: "youtube", postedOn: "2026-11-20", liveCheck });
      expect(out).toContain("Reported by creator");
      expect(out).not.toContain("Live on YouTube");
    }
  });
});
