import { describe, expect, it } from "vitest";
import { POST_PLATFORMS, type LoggedPost, type PostPlatform } from "./deliverable-types";
import { postVerdict } from "./post-verdict";

const post = (platform: PostPlatform, liveCheck?: LoggedPost["liveCheck"]): LoggedPost => ({
  url: "https://example.com/p",
  platform,
  postedOn: "2026-11-20",
  liveCheck,
});

describe("postVerdict (founder decision 3, 5 Dec: only YouTube posts are checked)", () => {
  it("a YouTube post with no verdict yet is pending", () => {
    expect(postVerdict(post("youtube"))).toEqual({ kind: "pending" });
  });

  it("carries the check date for live, not live and unknown", () => {
    for (const status of ["live", "not_live", "unknown"] as const) {
      const verdict = postVerdict(post("youtube", { status, checkedOn: "2026-12-01" }));
      expect(verdict).toEqual({ kind: status === "unknown" ? "unchecked" : status, checkedOn: "2026-12-01" });
    }
  });

  it("every other platform is reported by the creator, even if a verdict is attached", () => {
    for (const platform of POST_PLATFORMS.filter((p) => p !== "youtube")) {
      expect(postVerdict(post(platform))).toEqual({ kind: "reported" });
      expect(postVerdict(post(platform, { status: "live", checkedOn: "2026-12-01" }))).toEqual({ kind: "reported" });
    }
  });
});
