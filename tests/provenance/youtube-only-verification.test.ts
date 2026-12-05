import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EvidencePanel } from "@/components/deliverables/evidence-panel";
import { EvidenceLabel } from "@/components/deliverables/evidence-label";
import { DELIVERABLES_COPY } from "@/components/copy/deliverables";
import { MOCK_DEAL } from "@/components/deliverables/mock-deliverables";
import {
  EVIDENCE_STATES,
  POST_PLATFORMS,
  type Deliverable,
  type EvidenceState,
  type PostPlatform,
} from "@/components/deliverables/deliverable-types";

// Founder decision 3 (5 Dec 2026): auto-verifying that a post is live works only for YouTube, through the official
// API. Every other platform stays creator-reported until approved API access exists, and the UI must say so.
// This file proves it on what exists today: the creator's evidence screen (US-09). The Designer's copy IDs
// evidence.youtube.* / evidence.other (docs/design/pricing-and-invite.md section 7) are not built yet, so they are
// listed as todos at the end.

vi.mock("next/navigation", () => ({ usePathname: () => "/creator/deals", notFound: () => { throw new Error("NEXT_NOT_FOUND"); } }));

const VERIFIED = DELIVERABLES_COPY["dv.ev.label.verified"]; // "Verified by YouTube"
const REPORTED = DELIVERABLES_COPY["dv.ev.label.reported"]; // "Creator-reported"
const URLS: Record<PostPlatform, string> = {
  youtube: "https://www.youtube.com/watch?v=abc123",
  tiktok: "https://www.tiktok.com/@dana/video/1001",
  instagram: "https://www.instagram.com/reel/abc/",
  x: "https://x.com/dana/status/2002",
  other: "https://example.com/post/1",
};

function deliverable(platform: PostPlatform, state: EvidenceState, views = 4200): Deliverable {
  const base = MOCK_DEAL.deliverables[0]!;
  return {
    ...base,
    state: "approved",
    posts: [{ url: URLS[platform], platform, postedOn: "2026-11-20" }],
    evidence: { state, views, fileCount: 1, windowEndsOn: "2026-12-01", submittedOn: "2026-12-01" },
  };
}
const panel = (d: Deliverable) => renderToStaticMarkup(createElement(EvidencePanel, { dealId: "sample", startupName: "Pocketbook", deliverable: d }));

const NON_YOUTUBE = POST_PLATFORMS.filter((p) => p !== "youtube");

describe("the label itself", () => {
  it("'verified' is a status with a label; 'reported' is plain and never says verified", () => {
    const verified = renderToStaticMarkup(createElement(EvidenceLabel, { kind: "verified" }));
    const reported = renderToStaticMarkup(createElement(EvidenceLabel, { kind: "reported" }));
    expect(verified).toContain(VERIFIED);
    expect(reported).toContain(REPORTED);
    expect(reported.toLowerCase()).not.toContain("verified");
  });

  it("the verified wording names YouTube, so it cannot be true of any other platform", () => {
    expect(VERIFIED).toMatch(/youtube/i);
  });
});

describe("every platform and every evidence state: the word 'verified' appears only for YouTube read through the API", () => {
  const cases = POST_PLATFORMS.flatMap((platform) => EVIDENCE_STATES.map((state) => [platform, state] as const));

  // The four non-YouTube api_verified cases are the DEFECT pins below, so they are not repeated here.
  it.each(cases.filter(([, state]) => state !== "api_verified"))(
    "%s / %s never shows a verified label",
    (platform, state) => {
      const html = panel(deliverable(platform, state));
      expect(html).not.toContain(VERIFIED);
      expect(html.toLowerCase()).not.toMatch(/verified by/);
    },
  );

  it("youtube / api_verified shows 'Verified by YouTube' exactly once, with the views", () => {
    const html = panel(deliverable("youtube", "api_verified", 12430));
    expect(html.split(VERIFIED).length - 1).toBe(1);
    expect(html).toContain("12,430");
  });

  // DEFECT. EvidencePanel branches on evidence.state alone. If the backend (or mock data) ever hands it
  // state "api_verified" for a non-YouTube post, the screen prints "Verified by YouTube" over a TikTok, Instagram,
  // X or other post. The only guard today is that no code path produces that combination; the UI does not enforce
  // the founder rule. Fix: the verified branch must also require posts[0].platform === "youtube" (or the backend
  // contract must make the pair unrepresentable).
  it.fails.each(NON_YOUTUBE)("DEFECT: %s with evidence state api_verified must not render 'Verified by YouTube'", (platform) => {
    const html = panel(deliverable(platform, "api_verified"));
    expect(html).not.toContain(VERIFIED);
  });
});

describe("creator-reported platforms say so in the UI (founder decision 3)", () => {
  it.each(NON_YOUTUBE.filter((p) => p !== "other"))("%s: tells the creator the platform does not share views, and asks for their own numbers", (platform) => {
    const html = panel(deliverable(platform, "needs_creator_numbers"));
    expect(html).toMatch(/doesn&#x27;t share views with us|doesn't share views with us/);
    expect(html).toContain("Enter yours");
  });

  it("a submitted creator number is labelled Creator-reported, with the founder's accept-or-exclude window", () => {
    for (const platform of POST_PLATFORMS) {
      const html = panel(deliverable(platform, "creator_submitted"));
      expect(html, platform).toContain(REPORTED);
      expect(html, platform).not.toContain(VERIFIED);
      expect(html, platform).toMatch(/accept or exclude/);
    }
  });

  it("the sample deal never marks a non-YouTube post's numbers as verified", () => {
    for (const d of MOCK_DEAL.deliverables) {
      const platform = d.posts[0]?.platform;
      if (d.evidence?.state === "api_verified") expect(platform, `deliverable ${d.n}`).toBe("youtube");
    }
  });
});

describe("a YouTube failure falls back to creator-reported, never to verified", () => {
  it("api_retrying and creator_may_add never show the verified label and name the fallback", () => {
    const retrying = panel(deliverable("youtube", "api_retrying"));
    const may = panel(deliverable("youtube", "creator_may_add"));
    expect(retrying).not.toContain(VERIFIED);
    expect(may).not.toContain(VERIFIED);
    expect(retrying).toMatch(/keep trying every hour/);
    expect(may).toMatch(/add your own numbers/);
  });
});

describe("TODO until Frontend builds the Designer's evidence strings", () => {
  it.todo("evidence.youtube.pending 'YouTube check pending' shows while the official check has not returned");
  it.todo("evidence.youtube.verified 'Live post checked via YouTube API' appears only after an official API result, and claims liveness only (not ownership, performance or payment)");
  it.todo("evidence.youtube.failed 'We couldn't check this post on YouTube.' shows on API failure, and the post stays creator-reported");
  it.todo("evidence.other 'Creator-reported. Automatic post checks aren't available for this platform.' shows for every non-YouTube platform");
  it.todo("until the YouTube integration is verified end to end, even a YouTube post is shown as creator-reported (Designer spec section 7)");
});
