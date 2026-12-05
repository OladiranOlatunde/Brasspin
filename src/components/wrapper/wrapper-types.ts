// The data the link page needs (PRD 7.4.2, 7.4.8, FES-001 17.1). A typed contract for Backend to fill; until it
// ships, `mock-wrapper.ts` supplies samples. Nothing here carries a database id, a personal detail or a private
// deal term (PRD 7.4.8): the page may show only what a visitor is meant to see.

export type Verification = "youtube_verified" | "self_reported";

export type WrapperImage = { src: string; alt: string };

export type WrapperDemo =
  | { kind: "video"; posterSrc: string | null; embedUrl: string }
  | { kind: "screenshots"; images: readonly WrapperImage[] };

export type PublishedWrapper = {
  state: "published";
  code: string;
  creator: { displayName: string; avatarSrc: string | null; verification: Verification };
  startup: { name: string };
  hook: string;
  subheadline: string;
  demo: WrapperDemo | null;
  promo: { code: string; offerText: string } | null;
  ctaLabel: string;
  // Always the click-token redirect, `/try/{code}/go` (PRD 7.4.4). The page never links to the destination itself.
  ctaHref: string;
  // EC-36: the destination returned 4xx or 5xx. The page still shows and the button says so.
  destination: "reachable" | "unavailable";
  ogImageSrc: string | null;
  reportAction: string;
  // `/try/preview`: shows a "Sample" ribbon, is not indexed and records nothing (PRD 7.4.7).
  preview: boolean;
};

export type EndedWrapper = { state: "ended"; code: string; startup: { name: string; homeUrl: string | null } };
export type PausedWrapper = { state: "paused"; code: string; startup: { name: string; homeUrl: string | null } | null };
export type RevokedWrapper = { state: "revoked"; code: string; startup: { name: string; homeUrl: string | null } | null };
// An unknown link shows public content and attributes nothing (PRD 7.4.8).
export type UnknownWrapper = { state: "unknown" };

export type WrapperData = PublishedWrapper | EndedWrapper | PausedWrapper | RevokedWrapper | UnknownWrapper;

export const WRAPPER_STATES = ["published", "ended", "paused", "revoked", "unknown"] as const;
