import type { NewClick, TrackedLink, TrackingRepository } from "@/server/tracking/repository";
import type { WrapperRecord } from "@/server/tracking/wrapper";

// An in-memory TrackingRepository for tests. recordClick decides is_unique the way the SQL does:
// unique only if the same link and ip_hash have no click in the minutes before it.

export type StoredClick = NewClick & { isUnique: boolean };

export function makeLink(overrides: Partial<TrackedLink> = {}): TrackedLink {
  return {
    linkId: "66666666-6666-4666-8666-666666666666",
    destinationUrl: "https://acme.example.com/start",
    revokedAt: null,
    dealStatus: "active",
    linkMode: "direct",
    offerSlug: "make-videos-x7k2",
    ...overrides,
  };
}

export function makeWrapperRecord(overrides: Partial<WrapperRecord> = {}): WrapperRecord {
  return {
    linkRevokedAt: null,
    dealStatus: "active",
    linkMode: "wrapper",
    dealHookLine: "I stopped sending invoices by hand",
    promoCode: "ALEX20",
    offerStatus: "live",
    offerTitle: "Make 5 short videos about Acme",
    wrapperHeadline: null,
    wrapperSubheadline: "Invoices in under a minute.",
    demoVideoUrl: "https://www.youtube-nocookie.com/embed/abc123",
    ctaLabel: "Try Acme",
    couponText: "20% off the first year",
    startupName: "Acme",
    startupWebsiteUrl: "https://acme.example.com",
    creatorDisplayName: "Alex Rivera",
    socialPlatform: "youtube",
    socialVerification: "self_reported",
    ...overrides,
  };
}

export class FakeTrackingRepository implements TrackingRepository {
  readonly wrappers = new Map<string, WrapperRecord>();
  readonly links = new Map<string, TrackedLink>();
  readonly clicks: StoredClick[] = [];
  lookups: string[] = [];
  // Set to hold the click write open, to prove a response does not wait for it.
  holdRecord: Promise<void> | null = null;
  failLookup: Error | null = null;
  failRecord: Error | null = null;

  addLink(code: string, link: TrackedLink = makeLink()): void {
    this.links.set(code, link);
  }

  async findLinkByCode(code: string): Promise<TrackedLink | null> {
    this.lookups.push(code);
    if (this.failLookup) throw this.failLookup;
    return this.links.get(code) ?? null;
  }

  async findWrapperByCode(code: string): Promise<WrapperRecord | null> {
    this.lookups.push(code);
    if (this.failLookup) throw this.failLookup;
    return this.wrappers.get(code) ?? null;
  }

  async recordClick(click: NewClick): Promise<void> {
    if (this.holdRecord) await this.holdRecord;
    if (this.failRecord) throw this.failRecord;
    const windowMs = click.dedupeMinutes * 60_000;
    const seenBefore = this.clicks.some(
      (earlier) =>
        earlier.linkId === click.linkId &&
        earlier.ipHash === click.ipHash &&
        earlier.occurredAt.getTime() > click.occurredAt.getTime() - windowMs,
    );
    this.clicks.push({ ...click, isUnique: !seenBefore });
  }
}
