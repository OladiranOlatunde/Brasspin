import { CLICK_DEDUPE_MINUTES } from "@/config/constants";
import { classifyVisit, type HeaderReader } from "@/server/domain/tracking/classify";
import { clientIp } from "@/server/domain/tracking/client-ip";
import { mintClickToken } from "@/server/domain/tracking/click-token";
import { buildDestinationUrl } from "@/server/domain/tracking/destination";
import { normalizeLinkCode } from "@/server/domain/tracking/link-code";
import type { TrackingRepository } from "@/server/tracking/repository";
import type { WrapperLoad } from "@/server/tracking/wrapper";
import type { VisitorHasher } from "@/server/tracking/visitor-hash";

// The click path of GET /try/{code} (PRD 10.8.1, 7.4.4). The redirect is decided from one read;
// writing the click is handed back as a task for the caller to run after the response is sent,
// so logging can never slow or break the redirect.

export type TryServiceDeps = {
  repo: TrackingRepository;
  now: () => Date;
  randomBytes: (length: number) => Uint8Array;
  hashVisitor: VisitorHasher;
};

// `entry` is GET /try/{code}. `go` is the wrapper page's button, GET /try/{code}/go.
export type Hop = "entry" | "go";

export type Visit = { method: string; headers: HeaderReader };

export type TryOutcome =
  | { kind: "redirect"; location: string; record: (() => Promise<void>) | null }
  // Wrapper mode: 302 to the link page (R20, ADR-021 as amended). Never the destination, and
  // never a direct redirect. Nothing is counted: the click is the button on the page.
  | { kind: "wrapper"; location: string }
  | { kind: "not_found" }
  // The link was revoked or its deal is over.
  | { kind: "inactive" }
  // The stored destination is not a URL the redirect may use. Nothing is sent anywhere.
  | { kind: "unavailable" };

// Deals whose links no longer lead anywhere. revoked_at is the real switch (set when a deal is
// cancelled); these statuses are a second line so a deal that ended without it never redirects.
const INACTIVE_DEAL_STATUSES: ReadonlySet<string> = new Set(["cancelled", "lapsed", "expired_unconfirmed"]);

// The link page's address. Relative, so it stays on whichever host the visitor used (the short
// domain or the app origin; both resolve to the same handler, PRD 7.4.5).
const wrapperPath = (code: string) => `/try/${code}/link`;

// Only an https URL with no credentials is ever handed to the page.
function safeHttpsUrl(value: string | null): string | null {
  if (value === null) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.username === "" && url.password === "" ? url.toString() : null;
  } catch {
    return null;
  }
}
const safeHomeUrl = safeHttpsUrl;

export function createTryService(deps: TryServiceDeps) {
  async function resolve(rawCode: string, hop: Hop, visit: Visit): Promise<TryOutcome> {
    const code = normalizeLinkCode(rawCode);
    if (code === null) return { kind: "not_found" };

    const link = await deps.repo.findLinkByCode(code);
    if (link === null) return { kind: "not_found" };
    if (link.revokedAt !== null || INACTIVE_DEAL_STATUSES.has(link.dealStatus)) return { kind: "inactive" };

    const direct = link.linkMode === "direct";
    if (hop === "entry" && !direct) return { kind: "wrapper", location: wrapperPath(code) };
    // The wrapper's button only exists for wrapper links; a direct link has no second hop.
    if (hop === "go" && direct) return { kind: "not_found" };

    // Crawlers, link previews and prefetches get the redirect but are never counted and get no
    // token (US-07 "Bots are excluded"). So does anything that is not a plain GET.
    const uaClass = classifyVisit(visit.headers);
    const counted = visit.method === "GET" && (uaClass === "browser" || uaClass === "unknown");
    const clickToken = counted ? mintClickToken(deps.randomBytes) : null;

    const location = buildDestinationUrl({
      destinationUrl: link.destinationUrl,
      clickToken,
      offerSlug: link.offerSlug,
      linkCode: code,
    });
    if (location === null) return { kind: "unavailable" };

    if (clickToken === null) return { kind: "redirect", location, record: null };

    const occurredAt = deps.now();
    const ip = clientIp(visit.headers);
    return {
      kind: "redirect",
      location,
      // The hash is computed here, after the response, so it is off the hot path too.
      record: () =>
        deps.repo.recordClick({
          linkId: link.linkId,
          kind: hop === "go" ? "outbound_click" : "direct_click",
          ipHash: deps.hashVisitor(ip, occurredAt),
          uaClass,
          clickToken,
          occurredAt,
          dedupeMinutes: CLICK_DEDUPE_MINUTES,
        }),
    };
  }

  // The data the link page (/try/{code}/link) renders, as a typed result. Reads, writes nothing,
  // counts nothing. A direct-mode link has no page: its answer names where to send the visitor.
  async function loadWrapper(rawCode: string): Promise<WrapperLoad> {
    const code = normalizeLinkCode(rawCode);
    if (code === null) return { kind: "not_found" };
    const record = await deps.repo.findWrapperByCode(code);
    if (record === null) return { kind: "not_found" };
    if (record.linkMode === "direct") return { kind: "direct", redirectTo: `/try/${code}` };

    const startup = { name: record.startupName, homeUrl: safeHomeUrl(record.startupWebsiteUrl) };
    if (record.linkRevokedAt !== null || INACTIVE_DEAL_STATUSES.has(record.dealStatus)) {
      return { kind: "wrapper", data: { state: "revoked", code, startup } };
    }
    if (record.offerStatus === "paused") return { kind: "wrapper", data: { state: "paused", code, startup } };
    if (record.offerStatus === "expired" || record.offerStatus === "closed") {
      return { kind: "wrapper", data: { state: "ended", code, startup } };
    }
    return {
      kind: "wrapper",
      data: {
        state: "published",
        code,
        creator: {
          displayName: record.creatorDisplayName,
          verification:
            record.socialPlatform === "youtube" &&
            (record.socialVerification === "code_verified" || record.socialVerification === "oauth_verified")
              ? "youtube_verified"
              : "self_reported",
        },
        startup: { name: record.startupName },
        hook: record.dealHookLine ?? record.wrapperHeadline ?? record.offerTitle ?? "",
        subheadline: record.wrapperSubheadline ?? "",
        demoVideoUrl: safeHttpsUrl(record.demoVideoUrl),
        promo: record.promoCode === null ? null : { code: record.promoCode, offerText: record.couponText ?? "" },
        ctaLabel: record.ctaLabel,
        ctaHref: `/try/${code}/go`,
      },
    };
  }

  return { resolve, loadWrapper };
}

export type TryService = ReturnType<typeof createTryService>;
