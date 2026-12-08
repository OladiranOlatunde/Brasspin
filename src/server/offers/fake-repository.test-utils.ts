import {
  UniqueViolation,
  type AuditEntry,
  type ListFilters,
  type NewOfferRow,
  type OfferRepository,
  type OfferRow,
  type OfferWithStartup,
  type PublishChange,
  type StartupRow,
} from "@/server/offers/repository";
import type { Cursor } from "@/server/offers/cursor";

// An in-memory OfferRepository for tests. It behaves like the Drizzle one where it matters:
// unique slugs, publish only from draft, one founding listing per startup, founding numbers
// handed out as max + 1 within the cohort, and an audit row only when a change happened.

export const USER_A = "11111111-1111-4111-8111-111111111111";
export const USER_B = "22222222-2222-4222-8222-222222222222";
export const STARTUP_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const STARTUP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

export function makeStartup(overrides: Partial<StartupRow> = {}): StartupRow {
  return {
    id: STARTUP_A,
    ownerUserId: USER_A,
    slug: "acme",
    name: "Acme",
    websiteUrl: "https://acme.example.com",
    pitch: "Invoices in a minute",
    logoKey: null,
    country: "US",
    foundingPartnerNumber: null,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    medianReplyHours: null,
    ...overrides,
  };
}

export function makeOfferRow(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    startupId: STARTUP_A,
    slug: "make-videos-abcd",
    status: "draft",
    title: "Make 5 short videos about Acme",
    productUrl: "https://acme.example.com",
    objective: "signups",
    deliverableType: "sponsored_distribution",
    audienceProblem: "Solo founders waste hours on invoicing.",
    mustShow: "The invoice created in under 60 seconds.",
    noGo: "No claims about tax advice.",
    angleCards: [],
    contentFormats: [],
    targetRegions: [],
    targetLanguages: [],
    platforms: ["youtube"],
    minFollowers: null,
    followerMinIsRequired: false,
    beginnerFriendly: false,
    usageRights: { organic_repost: true, paid_ads_days: 0, spark_code: false, cross_post: true, collab_post: false },
    terms: {
      currency: "USD",
      deliverablesTotal: 5,
      baseCents: 50000,
      totalCapCents: 100000,
      bonus: { capCents: 50000 },
    },
    measurementDays: 14,
    attributionDays: 14,
    slotsTotal: 2,
    slotsFilled: 0,
    requireDraftLink: false,
    disclosureRequired: true,
    linkMode: "wrapper",
    couponCode: null,
    isFoundingListing: false,
    listingStartsAt: null,
    listingEndsAt: null,
    extensionUsed: false,
    createdAt: new Date("2026-12-02T10:00:00.000Z"),
    wrapperHeadline: null,
    wrapperSubheadline: null,
    demoVideoUrl: null,
    ctaLabel: "Try it",
    suggestedCta: null,
    productInFirst15s: false,
    experimentMode: false,
    payoutSchedule: "on_completion",
    payoutBatchSize: null,
    equityDiscussion: false,
    proofLinks: [],
    usesPromoCodes: false,
    couponText: null,
    isFeatured: false,
    featuredUntil: null,
    commercialSource: null,
    productState: null,
    knownLimitations: null,
    accountType: "creator_own",
    paymentDueDays: 14,
    rightsDetail: {},
    fitAnswers: null,
    publishAuthorityAckAt: null,
    ...overrides,
  };
}

export class FakeOfferRepository implements OfferRepository {
  startups = new Map<string, StartupRow>();
  offers = new Map<string, OfferRow>();
  audit: AuditEntry[] = [];
  verifiedPixels = new Set<string>();
  // Test hook: make the next publish look like it lost a race.
  loseNextPublish = false;
  // Test hook: make the next N inserts fail with a slug collision.
  slugCollisions = 0;

  addStartup(startup: StartupRow) {
    this.startups.set(startup.id, startup);
    return startup;
  }

  addOffer(offer: OfferRow) {
    this.offers.set(offer.id, offer);
    return offer;
  }

  private join(offer: OfferRow | undefined): OfferWithStartup | null {
    if (!offer) return null;
    const startup = this.startups.get(offer.startupId);
    return startup ? { offer, startup } : null;
  }

  async findStartupByOwner(userId: string) {
    return [...this.startups.values()].find((startup) => startup.ownerUserId === userId) ?? null;
  }

  async insertOffer(values: NewOfferRow, audit: AuditEntry): Promise<OfferRow> {
    if (this.slugCollisions > 0) {
      this.slugCollisions -= 1;
      throw new UniqueViolation("offers_slug_unique");
    }
    if ([...this.offers.values()].some((offer) => offer.slug === values.slug)) {
      throw new UniqueViolation("offers_slug_unique");
    }
    const row = makeOfferRow({ ...(values as Partial<OfferRow>), createdAt: values.createdAt as Date });
    this.offers.set(row.id, row);
    this.audit.push(audit);
    return row;
  }

  async findOfferBySlug(slug: string) {
    return this.join([...this.offers.values()].find((offer) => offer.slug === slug));
  }

  async findOfferById(id: string) {
    return this.join(this.offers.get(id));
  }

  async listLiveOffers(filters: ListFilters, cursor: Cursor | null, limit: number) {
    return [...this.offers.values()]
      .filter((offer) => offer.status === "live")
      .filter((offer) => !filters.format || offer.contentFormats.includes(filters.format))
      .filter((offer) => !filters.region || offer.targetRegions.includes(filters.region))
      .filter((offer) => !filters.language || offer.targetLanguages.includes(filters.language))
      .filter((offer) => !filters.platform || (offer.platforms ?? []).includes(filters.platform))
      .filter((offer) => filters.beginner !== true || offer.beginnerFriendly)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1))
      .filter((offer) => {
        if (!cursor) return true;
        const t = offer.createdAt.getTime();
        const c = cursor.createdAt.getTime();
        return t < c || (t === c && offer.id < cursor.id);
      })
      .slice(0, limit)
      .map((offer) => this.join(offer))
      .filter((row): row is OfferWithStartup => row !== null);
  }

  async isPixelVerified(startupId: string) {
    return this.verifiedPixels.has(startupId);
  }

  async hasFoundingListing(startupId: string) {
    return [...this.offers.values()].some((offer) => offer.startupId === startupId && offer.isFoundingListing);
  }

  async claimFoundingNumber(startupId: string, cohortSize: number) {
    const startup = this.startups.get(startupId);
    if (!startup) return null;
    if (startup.foundingPartnerNumber !== null) return startup.foundingPartnerNumber;
    const next = Math.max(0, ...[...this.startups.values()].map((s) => s.foundingPartnerNumber ?? 0)) + 1;
    if (next > cohortSize) return null;
    this.startups.set(startupId, { ...startup, foundingPartnerNumber: next });
    return next;
  }

  async publishOffer(change: PublishChange): Promise<OfferRow | null> {
    const offer = this.offers.get(change.offerId);
    if (this.loseNextPublish) {
      this.loseNextPublish = false;
      if (offer) this.offers.set(offer.id, { ...offer, status: "closed" });
      return null;
    }
    if (!offer || offer.status !== "draft") return null;
    const otherFounding = [...this.offers.values()].some(
      (other) => other.startupId === offer.startupId && other.isFoundingListing && other.id !== offer.id,
    );
    if (change.isFoundingListing && otherFounding) return null;
    const published: OfferRow = {
      ...offer,
      status: "live",
      listingStartsAt: change.listingStartsAt,
      listingEndsAt: change.listingEndsAt,
      isFoundingListing: change.isFoundingListing,
    };
    this.offers.set(offer.id, published);
    this.audit.push(change.audit);
    return published;
  }
}
