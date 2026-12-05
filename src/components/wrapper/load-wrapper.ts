import "server-only";
import { findMockWrapper, MOCK_WRAPPERS } from "./mock-wrapper";

// Mirrors the server contract posted in Backend PR #90 until it is merged. `destinationStatus` is a
// frontend-only EC-36 fixture because that PR's contract does not expose reachability (R27 disables T19).
export type WrapperLoadData =
  | {
      state: "published";
      creator: { displayName: string; verification: "youtube_verified" | "self_reported" };
      startup: { name: string };
      hook: string;
      subheadline: string;
      demoVideoUrl: string | null;
      promo: { code: string; offerText: string } | null;
      ctaLabel: string;
      ctaHref: string;
      destinationStatus?: "reachable" | "unavailable";
    }
  | { state: "ended"; startup: { name: string; homeUrl: string | null } }
  | { state: "paused"; startup: { name: string; homeUrl: string | null } }
  | { state: "revoked"; startup: { name: string; homeUrl: string | null } };

export type WrapperLoadResult =
  | { kind: "wrapper"; data: WrapperLoadData }
  | { kind: "direct"; redirectTo: string }
  | { kind: "not_found" };

function publishedResult(destinationStatus: "reachable" | "unavailable" = "reachable"): WrapperLoadResult {
  const sample = MOCK_WRAPPERS.published;
  return {
    kind: "wrapper",
    data: {
      state: "published",
      creator: { displayName: sample.creator.displayName, verification: sample.creator.verification },
      startup: { name: sample.startup.name },
      hook: sample.hook,
      subheadline: sample.subheadline,
      demoVideoUrl: sample.demo?.kind === "video" ? sample.demo.embedUrl : null,
      promo: sample.promo,
      ctaLabel: sample.ctaLabel,
      ctaHref: sample.ctaHref,
      destinationStatus,
    },
  };
}

// This local stand-in is replaced by `loadWrapper` from src/server/tracking/runtime when PR #90 lands.
// It is sample-only outside production, and never puts the founder's destination in the page data.
export async function loadWrapper(code: string): Promise<WrapperLoadResult> {
  if (process.env.NODE_ENV === "production") return { kind: "not_found" };
  if (code === "direct-mode") return { kind: "direct", redirectTo: `/try/${code}` };
  if (code === "unavailable") return publishedResult("unavailable");
  if (code === "published" || code === MOCK_WRAPPERS.published.code) return publishedResult();

  const sample = findMockWrapper(code);
  if (!sample) return { kind: "not_found" };
  if (sample.state === "published") return publishedResult(sample.destination);
  if (sample.state === "unknown") return { kind: "not_found" };
  if (!sample.startup) return { kind: "not_found" };
  return { kind: "wrapper", data: { state: sample.state, startup: sample.startup } };
}
