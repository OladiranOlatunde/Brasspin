import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EvidencePanel } from "@/components/deliverables/evidence-panel";
import { EvidenceLabel } from "@/components/deliverables/evidence-label";
import { SOCIAL_PLATFORMS, SOCIAL_VERIFICATIONS } from "@/server/domain/enums";
import { FakeTrackingRepository, makeWrapperRecord } from "@/server/tracking/fake-repository.test-utils";
import { createTryService } from "@/server/tracking/service";
import { createVisitorHasher } from "@/server/tracking/visitor-hash";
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

// Frontend's #130 replaced "Verified by YouTube" with a liveness label that carries its check date. Its claim is
// narrower: the post was live on YouTube when we checked. The words are written out here so a copy edit that widens
// the claim (verified, authentic, performance) fails this file instead of passing quietly.
const LIVE = "Live on YouTube"; // "Live on YouTube, checked {date}"
const REPORTED = DELIVERABLES_COPY["dv.ev.label.reported"]; // "Reported by creator"
type Check = "live" | "not_live" | "unknown" | "none";
const CHECKS: Check[] = ["live", "not_live", "unknown", "none"];
const URLS: Record<PostPlatform, string> = {
  youtube: "https://www.youtube.com/watch?v=abc123",
  tiktok: "https://www.tiktok.com/@dana/video/1001",
  instagram: "https://www.instagram.com/reel/abc/",
  x: "https://x.com/dana/status/2002",
  other: "https://example.com/post/1",
};

function deliverable(platform: PostPlatform, state: EvidenceState, views = 4200, check: Check = "none"): Deliverable {
  const base = MOCK_DEAL.deliverables[0]!;
  return {
    ...base,
    state: "approved",
    posts: [{ url: URLS[platform], platform, postedOn: "2026-11-20", ...(check === "none" ? {} : { liveCheck: { status: check, checkedOn: "2026-12-01" } }) }],
    evidence: { state, views, fileCount: 1, windowEndsOn: "2026-12-01", submittedOn: "2026-12-01" },
  };
}
const panel = (d: Deliverable) => renderToStaticMarkup(createElement(EvidencePanel, { dealId: "sample", startupName: "Pocketbook", deliverable: d }));

// What a person reads: the markup with tags (and so class names and attributes) removed.
const visibleText = (html: string) => html.replace(/<[^>]*>/g, " ");

const NON_YOUTUBE = POST_PLATFORMS.filter((p) => p !== "youtube");

describe("the label itself", () => {
  it("'live' is a status that names YouTube and the check date; 'reported' is plain and never says live or verified", () => {
    const live = renderToStaticMarkup(createElement(EvidenceLabel, { kind: "live", checkedOn: "2026-12-01" }));
    const reported = renderToStaticMarkup(createElement(EvidenceLabel, { kind: "reported" }));
    expect(live).toContain(LIVE);
    expect(live).toMatch(/checked/);
    expect(reported).toContain(REPORTED);
    expect(reported.toLowerCase()).not.toMatch(/verified|live/);
  });

  it("the live wording names YouTube and claims liveness only: not ownership, views, authenticity or payment", () => {
    const text = DELIVERABLES_COPY["dv.ev.label.live"];
    expect(text).toMatch(/youtube/i);
    expect(text.toLowerCase()).not.toMatch(/verified|views|authentic|genuine|owner|paid|performance/);
    expect(DELIVERABLES_COPY["dv.ev.api_live"].toLowerCase()).toContain("we don't read view counts");
  });
});

describe("every platform, evidence state and check verdict: 'Live on YouTube' only for a YouTube post the check found live", () => {
  const all = POST_PLATFORMS.flatMap((platform) => EVIDENCE_STATES.flatMap((state) => CHECKS.map((check) => [platform, state, check] as const)));

  it.each(all)("%s / %s / check %s", (platform, state, check) => {
    const html = panel(deliverable(platform, state, 4200, check));
    // The only place the live label may appear: a YouTube post, state api_verified, verdict live.
    const mayShowLive = platform === "youtube" && state === "api_verified" && check === "live";
    expect(html.includes(LIVE), "live label").toBe(mayShowLive);
    // The word "verified" is never shown to a person on this screen, whatever the platform or state.
    expect(visibleText(html).toLowerCase()).not.toMatch(/verified/);
  });

  it("youtube / api_verified / live shows the label once, with the check date, and no view count", () => {
    const html = panel(deliverable("youtube", "api_verified", 12430, "live"));
    expect(html.split(LIVE).length - 1).toBe(1);
    expect(html).toMatch(/checked/);
    expect(html).not.toContain("12,430");
  });

  it.each(["not_live", "unknown", "none"] as const)("youtube / api_verified with check %s is shown as reported by the creator", (check) => {
    const html = panel(deliverable("youtube", "api_verified", 4200, check));
    expect(html).toContain(REPORTED);
    expect(html).not.toContain(LIVE);
  });

  it.each(NON_YOUTUBE)("%s / api_verified, even with a live verdict attached, is reported and never live", (platform) => {
    const html = panel(deliverable(platform, "api_verified", 4200, "live"));
    expect(html).toContain(REPORTED);
    expect(html).not.toContain(LIVE);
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
      expect(html, platform).not.toContain(LIVE);
      expect(html, platform).toMatch(/accept or exclude/);
    }
  });

  it("the sample deal never shows a live label on a non-YouTube post", () => {
    for (const d of MOCK_DEAL.deliverables) {
      for (const post of d.posts) if (post.liveCheck?.status === "live") expect(post.platform, `deliverable ${d.n}`).toBe("youtube");
    }
  });
});

describe("a YouTube failure falls back to creator-reported, never to live", () => {
  it("api_retrying and creator_may_add never show the verified label and name the fallback", () => {
    const retrying = panel(deliverable("youtube", "api_retrying"));
    const may = panel(deliverable("youtube", "creator_may_add"));
    expect(retrying).not.toContain(LIVE);
    expect(may).not.toContain(LIVE);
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

// ---- The wrapper page's creator label (PRD 7.4.2): the same founder rule, through the real loader ----
// Backend's own test covers one TikTok case. This is the whole matrix: every platform against every verification
// level, plus a missing handle. Only YouTube, at a verified level, may come out as "youtube_verified".

async function wrapperLabel(socialPlatform: string | null, socialVerification: string | null): Promise<string | undefined> {
  const repo = new FakeTrackingRepository();
  repo.wrappers.set("alex-acme", makeWrapperRecord({ socialPlatform, socialVerification }));
  const service = createTryService({
    repo,
    now: () => new Date("2026-12-05T10:00:00.000Z"),
    randomBytes: (length) => new Uint8Array(length).fill(1),
    hashVisitor: createVisitorHasher("qa-test-secret-qa-test-secret-qa"),
  });
  const result = await service.loadWrapper("alex-acme");
  return result.kind === "wrapper" && result.data.state === "published" ? result.data.creator.verification : undefined;
}

describe("wrapper page creator label: YouTube-only, every platform and level", () => {
  const matrix = SOCIAL_PLATFORMS.flatMap((platform) => SOCIAL_VERIFICATIONS.map((level) => [platform, level] as const));

  it.each(matrix)("%s handle at level %s", async (platform, level) => {
    const expected = platform === "youtube" && (level === "code_verified" || level === "oauth_verified") ? "youtube_verified" : "self_reported";
    expect(await wrapperLabel(platform, level)).toBe(expected);
  });

  it("a platform name the schema does not know, or a missing handle, is self-reported", async () => {
    expect(await wrapperLabel("mastodon", "oauth_verified")).toBe("self_reported");
    expect(await wrapperLabel("YouTube", "code_verified")).toBe("self_reported"); // case-exact: stored values are lower-case
    expect(await wrapperLabel(null, "oauth_verified")).toBe("self_reported");
    expect(await wrapperLabel("youtube", null)).toBe("self_reported");
  });
});
