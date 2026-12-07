import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FounderDeliverablePage from "@/app/(app)/founder/deals/[dealId]/deliverables/[n]/page";
import type { LoggedPost } from "./deliverable-types";
import { FounderPostList } from "./founder-post-list";

const yt = (liveCheck?: LoggedPost["liveCheck"]): LoggedPost => ({ url: "https://www.youtube.com/watch?v=a", platform: "youtube", postedOn: "2026-11-20", liveCheck });
const tiktok: LoggedPost = { url: "https://www.tiktok.com/@d/video/1", platform: "tiktok", postedOn: "2026-11-24", liveCheck: { status: "live", checkedOn: "2026-12-01" } };
const html = (posts: readonly LoggedPost[]) => renderToStaticMarkup(<FounderPostList posts={posts} />);

describe("FounderPostList", () => {
  it("shows live and the check date for a YouTube post with a live verdict, with a verified icon and tint", () => {
    const out = html([yt({ status: "live", checkedOn: "2026-12-01" })]);
    expect(out).toContain("Live on YouTube, checked Tue 1 Dec 2026");
    expect(out).toContain("bg-verified-tint");
  });

  it("says not live, with the date, in the alert tone", () => {
    const out = html([yt({ status: "not_live", checkedOn: "2026-12-02" })]);
    expect(out).toContain("Not live on YouTube, checked Wed 2 Dec 2026");
    expect(out).toContain("bg-disputed-tint");
  });

  it("says plainly when the check could not answer, and when it has not run yet", () => {
    expect(html([yt({ status: "unknown", checkedOn: "2026-12-02" })])).toContain("We couldn&#x27;t check this post on YouTube.");
    const pending = html([yt()]);
    expect(pending).toContain("YouTube check pending");
    expect(pending).not.toContain("Live on YouTube");
  });

  it("never calls another platform live, even if a verdict is attached, and says it is creator-reported", () => {
    const out = html([tiktok]);
    expect(out).toContain("Reported by creator");
    expect(out).toContain("Creator-reported. We have not independently checked whether this post is live.");
    expect(out).not.toContain("Live on YouTube");
    expect(out).not.toContain("bg-verified-tint");
  });

  it("never claims a view count or 'Verified by YouTube'", () => {
    const out = html([yt({ status: "live", checkedOn: "2026-12-01" }), tiktok]);
    expect(out).not.toMatch(/\d views/);
    expect(out).not.toContain("Verified by YouTube");
  });

  it("opens posts in a new tab without referrer or opener, and says so when there are none", () => {
    expect(html([tiktok])).toContain('rel="noopener noreferrer nofollow"');
    expect(html([])).toContain("No post has been logged yet.");
  });
});

describe("founder deliverable page", () => {
  const page = async (n: string, dealId = "sample") =>
    renderToStaticMarkup(await FounderDeliverablePage({ params: Promise.resolve({ dealId, n }) }));

  it("lists the YouTube post with its verdict and date", async () => {
    const out = await page("11");
    expect(out).toContain("Live on YouTube, checked Tue 1 Dec 2026");
    expect(out.split("<h1").length - 1).toBe(1);
  });

  it("is a 404 for an unknown deal or deliverable", async () => {
    await expect(page("999")).rejects.toMatchObject({ digest: expect.stringContaining("404") });
    await expect(page("11", "nope")).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("offers the review only when the creator submitted numbers", async () => {
    expect(await page("15")).toContain("Review the reported numbers");
    expect(await page("11")).not.toContain("Review the reported numbers");
  });
});
