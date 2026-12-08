import { UniqueViolation, type AuditEntry, type OfferRow, type StartupRow } from "@/server/offers/repository";
import type {
  AcceptChange,
  ApplicationContext,
  ApplicationRepository,
  ApplicationRow,
  CreateApplication,
  CreatorRow,
  DeclineChange,
  OfferWithOwner,
  SocialAccountRef,
} from "@/server/applications/repository";

// An in-memory ApplicationRepository for tests. It behaves like the Drizzle one where it
// matters: unique handles, one profile per user, one application per creator and offer, one
// promo code per startup among live deals, and accept as one atomic change that writes nothing
// when the offer is no longer live with a free slot or the application is no longer submitted.

export type FakeDeal = {
  id: string;
  offerId: string;
  applicationId: string;
  startupId: string;
  creatorId: string;
  status: string;
  termsSnapshot: unknown;
  termsHash: string;
  canonVersion?: number;
  measurementDays: number;
  attributionDays: number;
  promoCode: string | null;
  linkMode: string;
  acceptedAt: Date;
  confirmBy: Date;
};

export class FakeApplicationRepository implements ApplicationRepository {
  readonly offers = new Map<string, OfferWithOwner>();
  readonly creators = new Map<string, CreatorRow>();
  readonly attested = new Map<string, Date>();
  readonly applications = new Map<string, ApplicationRow>();
  readonly deals = new Map<string, FakeDeal>();
  readonly audit: AuditEntry[] = [];
  // Runs before an insert or accept, so a test can slip a competing change in first.
  beforeCreate: (() => void) | null = null;
  beforeAccept: (() => void) | null = null;
  createCalls = 0;
  acceptCalls = 0;

  addOffer(offer: OfferRow, startup: StartupRow): void {
    this.offers.set(offer.id, { offer, startup });
  }

  addCreator(row: Pick<CreatorRow, "id" | "userId"> & Partial<CreatorRow>): CreatorRow {
    const creator: CreatorRow = {
      handle: `creator-${row.id.slice(0, 4)}`,
      displayName: "Creator",
      bio: null,
      niches: [],
      languages: [],
      country: null,
      createdAt: new Date("2026-12-01T00:00:00.000Z"),
      formats: [],
      audienceCountries: [],
      activeDealsBand: null,
      ...row,
    };
    this.creators.set(creator.id, creator);
    return creator;
  }

  addApplication(partial: Pick<ApplicationRow, "id" | "offerId" | "creatorId"> & Partial<ApplicationRow>): ApplicationRow {
    const application: ApplicationRow = {
      pitch: "I make dev tool walkthroughs.",
      usesProduct: "tried",
      usesNote: null,
      workLinks: ["https://youtube.com/watch?v=abc123"],
      platform: "youtube",
      socialAccountId: null,
      activeDealsSelfReported: null,
      status: "submitted",
      decidedAt: null,
      createdAt: new Date("2026-12-02T10:00:00.000Z"),
      comprehensionNote: null,
      angleIndex: null,
      ...partial,
    };
    this.applications.set(application.id, application);
    return application;
  }

  addDeal(deal: Partial<FakeDeal> & Pick<FakeDeal, "id" | "startupId">): void {
    this.deals.set(deal.id, {
      offerId: "",
      applicationId: deal.id,
      creatorId: "",
      status: "active",
      termsSnapshot: {},
      termsHash: "",
      measurementDays: 14,
      attributionDays: 14,
      promoCode: null,
      linkMode: "wrapper",
      acceptedAt: new Date("2026-12-02T10:00:00.000Z"),
      confirmBy: new Date("2026-12-05T10:00:00.000Z"),
      ...deal,
    });
  }

  async findOfferWithStartup(offerId: string): Promise<OfferWithOwner | null> {
    return this.offers.get(offerId) ?? null;
  }

  async findCreatorByUser(userId: string): Promise<CreatorRow | null> {
    return [...this.creators.values()].find((creator) => creator.userId === userId) ?? null;
  }

  async findAdultAttestedAt(userId: string): Promise<Date | null> {
    return this.attested.get(userId) ?? null;
  }

  async findApplicationByOfferAndCreator(offerId: string, creatorId: string): Promise<ApplicationRow | null> {
    return (
      [...this.applications.values()].find((row) => row.offerId === offerId && row.creatorId === creatorId) ?? null
    );
  }

  readonly socialAccounts = new Map<string, { id: string; creatorId: string; platform: string; handle: string }>();

  async findSocialAccount(platform: string, handle: string): Promise<SocialAccountRef | null> {
    const found = [...this.socialAccounts.values()].find((row) => row.platform === platform && row.handle === handle);
    return found ? { id: found.id, creatorId: found.creatorId } : null;
  }

  async createApplication(input: CreateApplication): Promise<ApplicationRow> {
    this.createCalls += 1;
    this.beforeCreate?.();
    const { application, newCreator } = input;
    const creators = [...this.creators.values()];
    if (newCreator) {
      if (creators.some((creator) => creator.userId === newCreator.row.userId)) {
        throw new UniqueViolation("creators_user_id_unique");
      }
      if (creators.some((creator) => creator.handle === newCreator.row.handle)) {
        throw new UniqueViolation("creators_handle_unique");
      }
    }
    const applications = [...this.applications.values()];
    if (applications.some((row) => row.offerId === application.offerId && row.creatorId === application.creatorId)) {
      throw new UniqueViolation("applications_offer_creator_unique");
    }

    const { profile } = input;
    if (newCreator) {
      this.addCreator({
        id: newCreator.row.id ?? crypto.randomUUID(),
        userId: newCreator.row.userId,
        handle: newCreator.row.handle,
        displayName: newCreator.row.displayName,
        createdAt: newCreator.row.createdAt ?? new Date(),
        formats: profile.formats,
        audienceCountries: profile.audienceCountries,
        activeDealsBand: profile.activeDealsBand,
      });
      this.attested.set(newCreator.row.userId, newCreator.adultAttestedAt);
    } else {
      const current = this.creators.get(application.creatorId);
      if (current) {
        this.creators.set(current.id, {
          ...current,
          formats: profile.formats.length > 0 ? profile.formats : current.formats,
          audienceCountries: profile.audienceCountries.length > 0 ? profile.audienceCountries : current.audienceCountries,
          activeDealsBand: profile.activeDealsBand ?? current.activeDealsBand,
        });
      }
    }
    let socialAccountId: string;
    if ("row" in input.socialAccount) {
      const { row } = input.socialAccount;
      socialAccountId = row.id ?? crypto.randomUUID();
      this.socialAccounts.set(socialAccountId, {
        id: socialAccountId,
        creatorId: row.creatorId,
        platform: row.platform,
        handle: row.handle,
      });
    } else {
      socialAccountId = input.socialAccount.existingId;
    }
    const stored = this.addApplication({
      id: application.id ?? crypto.randomUUID(),
      offerId: application.offerId,
      creatorId: application.creatorId,
      pitch: application.pitch,
      usesProduct: application.usesProduct,
      usesNote: application.usesNote ?? null,
      workLinks: application.workLinks ?? [],
      platform: application.platform,
      socialAccountId,
      angleIndex: application.angleIndex ?? null,
      activeDealsSelfReported: application.activeDealsSelfReported ?? null,
      comprehensionNote: application.comprehensionNote ?? null,
      status: application.status ?? "submitted",
      createdAt: application.createdAt ?? new Date(),
    });
    this.audit.push(...input.audit);
    return stored;
  }

  async findApplicationContext(applicationId: string): Promise<ApplicationContext | null> {
    const application = this.applications.get(applicationId);
    if (!application) return null;
    const row = this.offers.get(application.offerId);
    const creator = this.creators.get(application.creatorId);
    if (!row || !creator) return null;
    const deal = [...this.deals.values()].find((candidate) => candidate.applicationId === application.id);
    return {
      application,
      offer: row.offer,
      startup: row.startup,
      applicantUserId: creator.userId,
      deal: deal ? { id: deal.id, termsHash: deal.termsHash } : null,
    };
  }

  async findDealByPromo(startupId: string, promoCode: string): Promise<{ dealId: string } | null> {
    const found = [...this.deals.values()].find(
      (deal) =>
        deal.startupId === startupId &&
        deal.status !== "cancelled" &&
        deal.promoCode !== null &&
        deal.promoCode.toLowerCase() === promoCode.toLowerCase(),
    );
    return found ? { dealId: found.id } : null;
  }

  async acceptApplication(change: AcceptChange): Promise<{ dealId: string } | null> {
    this.acceptCalls += 1;
    this.beforeAccept?.();
    const row = this.offers.get(change.offerId);
    const application = this.applications.get(change.applicationId);
    if (!row || !application) return null;
    const { offer } = row;
    // The same guards as the SQL: a live offer with a free slot, and a still-submitted application.
    if (offer.status !== change.offerFrom || offer.slotsTotal === null || offer.slotsFilled >= offer.slotsTotal) return null;
    if (application.status !== change.applicationFrom) return null;
    if (change.promoCode !== null) {
      const clash = await this.findDealByPromo(change.startupId, change.promoCode);
      if (clash) throw new UniqueViolation("deals_promo_unique");
    }

    const slotsFilled = offer.slotsFilled + 1;
    const becameFull = slotsFilled >= offer.slotsTotal;
    this.offers.set(offer.id, {
      ...row,
      offer: { ...offer, slotsFilled, status: becameFull ? change.offerFilledTo : offer.status },
    });
    this.applications.set(application.id, { ...application, status: change.applicationTo, decidedAt: change.acceptedAt });
    this.deals.set(change.dealId, {
      id: change.dealId,
      offerId: change.offerId,
      applicationId: change.applicationId,
      startupId: change.startupId,
      creatorId: change.creatorId,
      status: change.dealStatus,
      termsSnapshot: change.termsSnapshot,
      termsHash: change.termsHash,
      canonVersion: change.canonVersion,
      measurementDays: change.measurementDays,
      attributionDays: change.attributionDays,
      promoCode: change.promoCode,
      linkMode: change.linkMode,
      acceptedAt: change.acceptedAt,
      confirmBy: change.confirmBy,
    });
    const base = { actorUserId: change.actorUserId, requestId: change.requestId };
    this.audit.push(
      {
        ...base,
        action: "application.transition",
        entityType: "application",
        entityId: change.applicationId,
        before: { status: change.applicationFrom },
        after: { status: change.applicationTo, deal_id: change.dealId },
      },
      {
        ...base,
        action: "deal.create",
        entityType: "deal",
        entityId: change.dealId,
        before: null,
        after: {
          status: change.dealStatus,
          terms_hash: change.termsHash,
          canon_version: change.canonVersion,
          application_id: change.applicationId,
          offer_id: change.offerId,
        },
      },
    );
    if (becameFull) {
      this.audit.push({
        ...base,
        action: "offer.transition",
        entityType: "offer",
        entityId: change.offerId,
        before: { status: change.offerFrom },
        after: { status: change.offerFilledTo, slots_filled: slotsFilled },
      });
    }
    return { dealId: change.dealId };
  }

  async declineApplication(change: DeclineChange): Promise<boolean> {
    const application = this.applications.get(change.applicationId);
    if (!application || application.status !== change.from) return false;
    this.applications.set(application.id, { ...application, status: change.to, decidedAt: change.decidedAt });
    this.audit.push(change.audit);
    return true;
  }
}
