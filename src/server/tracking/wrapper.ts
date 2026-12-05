// What the link page (/try/{code}/link) needs, as the server can supply it (PRD 7.4.2, 7.4.8). The
// Frontend renders it; it never receives a database id, a destination URL, an email address or a
// private deal term (PRD 7.4.8). The destination is reached only through /try/{code}/go, so the
// page's button is always `ctaHref` and never the founder's URL.

export type WrapperVerification = "youtube_verified" | "self_reported";

export type PublishedWrapperData = {
  state: "published";
  code: string;
  creator: { displayName: string; verification: WrapperVerification };
  startup: { name: string };
  hook: string;
  subheadline: string;
  // The founder's demo video URL, https only, as stored. Whether its host may be embedded is the
  // page's second check (C-36 allowlist); the server does not fetch it.
  demoVideoUrl: string | null;
  promo: { code: string; offerText: string } | null;
  ctaLabel: string;
  ctaHref: string;
};

export type EndedWrapperData = { state: "ended"; code: string; startup: { name: string; homeUrl: string | null } };
export type PausedWrapperData = { state: "paused"; code: string; startup: { name: string; homeUrl: string | null } };
export type RevokedWrapperData = { state: "revoked"; code: string; startup: { name: string; homeUrl: string | null } };

export type WrapperPageData = PublishedWrapperData | EndedWrapperData | PausedWrapperData | RevokedWrapperData;

// The typed answer of `loadWrapper(code)`.
//  - wrapper:   render the page from `data`.
//  - direct:    the link is in direct mode; send the visitor to `redirectTo` (/try/{code}). The page
//               must never show the destination for it.
//  - not_found: unknown, malformed or reserved code. The page shows public content and attributes
//               nothing (PRD 7.4.8).
export type WrapperLoad =
  | { kind: "wrapper"; data: WrapperPageData }
  | { kind: "direct"; redirectTo: string }
  | { kind: "not_found" };

// One link with what the page shows, read in one query. Not on the redirect's hot path.
export type WrapperRecord = {
  linkRevokedAt: Date | null;
  dealStatus: string;
  linkMode: string;
  dealHookLine: string | null;
  promoCode: string | null;
  offerStatus: string;
  offerTitle: string | null;
  wrapperHeadline: string | null;
  wrapperSubheadline: string | null;
  demoVideoUrl: string | null;
  ctaLabel: string;
  couponText: string | null;
  startupName: string;
  startupWebsiteUrl: string;
  creatorDisplayName: string;
  // The handle the creator applied with: its platform and verification level. Null when the
  // application carried none.
  socialPlatform: string | null;
  socialVerification: string | null;
};
