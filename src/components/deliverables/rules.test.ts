import { describe, expect, it } from "vitest";
import { DELIVERABLE_LIMITS } from "./deliverable-limits";
import { canAddCrossPost, nextStep, platformMatchesUrl, validateDraftLink, validatePostForm } from "./deliverable-rules";
import { DELIVERABLE_STATES, EVIDENCE_STATES, type Deliverable } from "./deliverable-types";
import { checkFiles, parseViews } from "./evidence-rules";

function deliverable(over: Partial<Deliverable> = {}): Deliverable {
  return {
    n: 1,
    format: "Video",
    dueOn: "2026-12-19",
    mustShow: "x",
    mustAvoid: "y",
    disclosureRequired: true,
    requireDraft: false,
    platformsAllowed: ["youtube", "tiktok"],
    trackingCode: "dana-northwind",
    state: "pending",
    posts: [],
    ...over,
  };
}

describe("nextStep (PRD 10.5.4)", () => {
  it.each([
    [{ state: "pending", requireDraft: false }, "log_post"],
    [{ state: "pending", requireDraft: true }, "submit_draft"],
    [{ state: "draft_submitted" }, "waiting"],
    [{ state: "changes_requested" }, "submit_draft"],
    [{ state: "draft_approved" }, "log_post"],
    [{ state: "posted" }, "waiting"],
    [{ state: "approved" }, "none"],
    [{ state: "fix_requested" }, "resubmit_post"],
    [{ state: "rejected" }, "none"],
    [{ state: "lapsed" }, "none"],
  ] as const)("%j is %s", (over, expected) => {
    expect(nextStep(deliverable(over))).toBe(expected);
  });

  it("covers every state in the machine", () => {
    for (const state of DELIVERABLE_STATES) expect(nextStep(deliverable({ state }))).toBeTypeOf("string");
  });

  it("asks for numbers once the platform cannot supply them, but only after a post exists", () => {
    const post = { url: "https://www.tiktok.com/@a/video/1", platform: "tiktok" as const, postedOn: "2026-12-01" };
    for (const state of ["needs_creator_numbers", "private_video", "creator_may_add"] as const) {
      expect(nextStep(deliverable({ state: "approved", posts: [post], evidence: { state } }))).toBe("add_numbers");
      expect(nextStep(deliverable({ state: "approved", posts: [], evidence: { state } }))).toBe("none");
    }
    for (const state of EVIDENCE_STATES.filter((s) => !["needs_creator_numbers", "private_video", "creator_may_add"].includes(s))) {
      expect(nextStep(deliverable({ state: "approved", posts: [post], evidence: { state } }))).toBe("none");
    }
  });

  it("allows a cross-post only after a post exists", () => {
    expect(DELIVERABLE_STATES.filter((state) => canAddCrossPost(deliverable({ state })))).toEqual(["posted", "approved"]);
  });
});

describe("platformMatchesUrl", () => {
  it.each([
    ["https://www.youtube.com/watch?v=abc", "youtube", true],
    ["https://youtu.be/abc", "youtube", true],
    ["https://www.tiktok.com/@a/video/1", "tiktok", true],
    ["https://x.com/a/status/1", "x", true],
    ["https://twitter.com/a/status/1", "x", true],
    ["https://www.instagram.com/p/abc", "instagram", true],
    ["https://anything.example/post", "other", true],
    ["https://www.tiktok.com/@a/video/1", "youtube", false],
    ["https://evilyoutube.com/watch", "youtube", false],
    ["https://www.youtube.com.evil.example/watch", "youtube", false],
    ["http://www.youtube.com/watch?v=abc", "youtube", false],
    ["javascript:alert(1)", "other", false],
    ["https://user:pw@www.youtube.com/watch", "youtube", false],
  ] as const)("%s on %s is %s", (url, platform, expected) => {
    expect(platformMatchesUrl(url, platform)).toBe(expected);
  });
});

describe("validateDraftLink", () => {
  it("accepts an https link and rejects the rest", () => {
    expect(validateDraftLink("https://www.loom.com/share/abc")).toEqual({});
    expect(validateDraftLink("loom.com/share/abc")).toEqual({ link: "dv.err.link" });
    expect(validateDraftLink("")).toEqual({ link: "dv.err.link" });
    expect(validateDraftLink(`https://example.com/${"a".repeat(DELIVERABLE_LIMITS.LINK_MAX)}`)).toEqual({ link: "dv.err.link" });
  });
});

describe("validatePostForm (PRD US-06)", () => {
  const good = { url: "https://www.youtube.com/watch?v=abc", platform: "youtube" as const, disclosed: true };

  it("accepts a link on a listed platform with the disclosure ticked", () => {
    expect(validatePostForm(good, deliverable())).toEqual({});
  });

  it("requires a link, a platform and, when the offer asks, the disclosure", () => {
    expect(validatePostForm({ url: "", platform: null, disclosed: false }, deliverable())).toEqual({
      link: "dv.err.link",
      platform: "dv.err.platform.choose",
      disclosure: "dv.err.disclosure",
    });
  });

  it("does not ask for the disclosure when the offer does not require it", () => {
    expect(validatePostForm({ ...good, disclosed: false }, deliverable({ disclosureRequired: false }))).toEqual({});
  });

  it("blocks a platform the offer does not list, with its own message", () => {
    expect(
      validatePostForm({ url: "https://x.com/a/status/1", platform: "x", disclosed: true }, deliverable()).platform,
    ).toBe("dv.err.platform.unlisted");
  });

  it("blocks a link that is not on the chosen platform", () => {
    expect(
      validatePostForm({ url: "https://www.tiktok.com/@a/video/1", platform: "youtube", disclosed: true }, deliverable()).platform,
    ).toBe("dv.err.platform.mismatch");
  });

  it("does not add a second message about the platform when the link itself is bad", () => {
    expect(validatePostForm({ url: "nope", platform: "youtube", disclosed: true }, deliverable())).toEqual({ link: "dv.err.link" });
  });

  it("rejects the same post twice but allows a cross-post on another platform", () => {
    const first = { url: good.url, platform: "youtube" as const, postedOn: "2026-12-01" };
    expect(validatePostForm(good, deliverable({ posts: [first] })).link).toBe("dv.err.link.dupe");
    expect(
      validatePostForm({ url: "https://www.tiktok.com/@a/video/1", platform: "tiktok", disclosed: true }, deliverable({ posts: [first] })),
    ).toEqual({});
  });
});

describe("checkFiles (C-19)", () => {
  const file = (over = {}) => ({ name: "a.png", size: 1000, type: "image/png", ...over });

  it("accepts png, jpeg and webp up to 5 MB, five at most", () => {
    expect(checkFiles([file(), file({ type: "image/jpeg" }), file({ type: "image/webp" })])).toEqual({ problems: [], tooMany: false });
    expect(checkFiles(Array.from({ length: 5 }, () => file())).tooMany).toBe(false);
    expect(checkFiles(Array.from({ length: 6 }, () => file())).tooMany).toBe(true);
  });

  it("flags the 5 MB boundary, wrong types and empty files by name", () => {
    expect(checkFiles([file({ size: DELIVERABLE_LIMITS.MAX_FILE_BYTES })]).problems).toEqual([]);
    expect(checkFiles([file({ name: "big.png", size: DELIVERABLE_LIMITS.MAX_FILE_BYTES + 1 })]).problems).toEqual([
      { name: "big.png", reason: "size" },
    ]);
    expect(checkFiles([file({ name: "a.gif", type: "image/gif" }), file({ name: "a.pdf", type: "application/pdf" })]).problems).toEqual([
      { name: "a.gif", reason: "type" },
      { name: "a.pdf", reason: "type" },
    ]);
    expect(checkFiles([file({ name: "e.png", size: 0 })]).problems).toEqual([{ name: "e.png", reason: "empty" }]);
  });
});

describe("parseViews", () => {
  it("reads whole numbers, with or without thousands separators", () => {
    expect(parseViews("0")).toBe(0);
    expect(parseViews(" 12430 ")).toBe(12430);
    expect(parseViews("12,430")).toBe(12430);
  });

  it.each(["", "1.5", "-3", "1,2,3", "12,43", "abc", "1e5", "999999999999999"])("rejects %j", (text) => {
    expect(parseViews(text)).toBeNull();
  });
});
