import { FOUNDING_COHORT_SIZE, LISTING_DAYS, LISTING_PRICE_CENTS } from "@/config/constants";
import type { ApiErrorCode } from "@/server/http/error-response";
import type { CreateOfferInput, ValidationDetail } from "@/server/domain/offer-input";
import { issuesToDetails } from "@/server/domain/offer-input";
import { missingToPublish } from "@/server/domain/offer-completeness";
import {
  describeTerms,
  hasConversionBonus,
  hasCommercialLadder,
  termsSchema,
  validateOfferTerms,
  type Terms,
} from "@/server/domain/terms";
import { allowedEvents, offerMachine, transitionOffer } from "@/server/domain/states";
import type { OfferStatus } from "@/server/domain/enums";
import { can } from "@/server/policy/can";
import type { PassService } from "@/server/passes/service";
import { encodeCursor, type Cursor } from "@/server/offers/cursor";
import { toOwnerOffer, toPublicOffer } from "@/server/offers/presenter";
import {
  UniqueViolation,
  type ListFilters,
  type NewOfferRow,
  type OfferRepository,
  type OfferWithStartup,
} from "@/server/offers/repository";
import { buildSlug } from "@/server/offers/slug";

export type ServiceFailure = {
  ok: false;
  code: ApiErrorCode;
  message: string;
  details?: unknown;
  extra?: Record<string, unknown>;
};
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export type OfferServiceDeps = {
  repo: OfferRepository;
  now: () => Date;
  newId: () => string;
  randomSuffix: () => string;
  // Passes (ADR-035, founder-approved). When given, publishing needs an active pass and the old
  // founding-listing path below is not used. The runtime always gives it; only tests built before
  // passes leave it out, and they exercise the dormant founding path.
  passes?: Pick<PassService, "checkPublish" | "publishUnderPass">;
  // BOARD_ENABLED. While off, only the owner can read an offer by its slug: nobody can browse the
  // board. Left out, the board is on (tests build the service directly; the runtime always passes it).
  boardEnabled?: () => boolean;
};

const SLUG_ATTEMPTS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const fail = (
  code: ApiErrorCode,
  message: string,
  details?: unknown,
  extra?: Record<string, unknown>,
): ServiceFailure => ({ ok: false, code, message, details, extra });

const ok = <T>(value: T): ServiceResult<T> => ({ ok: true, value });

// The public action names a 409 lists in `details.allowed` (PRD 10.6.1). Only transitions a
// founder can trigger are listed; scheduler and webhook transitions are not user actions.
const ACTION_BY_EVENT: Record<string, string> = {
  publish_free: "publish",
  publish_paid: "publish",
  pause: "pause",
  resume: "resume",
  close: "close",
};

export function allowedActions(status: OfferStatus): string[] {
  const actions = offerMachine.transitions
    .filter(
      (transition) =>
        transition.from.includes(status) &&
        (transition.actors === null || transition.actors.includes("founder")) &&
        ACTION_BY_EVENT[transition.event] !== undefined,
    )
    .map((transition) => ACTION_BY_EVENT[transition.event] as string);
  return [...new Set(actions)];
}

export type CreatedOffer = { id: string; status: "draft"; slug: string; summary: string };
export type OfferPage = { items: ReturnType<typeof toPublicOffer>[]; next_cursor: string | null };
export type PublishedOffer = { status: "live"; founding_partner_number: number | null };

export function createOfferService(deps: OfferServiceDeps) {
  const { repo } = deps;

  async function createOffer(userId: string, input: CreateOfferInput, requestId: string): Promise<ServiceResult<CreatedOffer>> {
    const startup = await repo.findStartupByOwner(userId);
    if (!startup) {
      return fail("state_conflict", "Create your startup profile before you create an offer.", {
        allowed: ["PUT /startups/me"],
      });
    }

    const issues = validateOfferTerms({
      terms: input.terms,
      deliverableType: input.deliverable_type,
      commercialSource: input.commercial_source,
    });
    if (issues.length > 0) return fail("validation_error", issues[0]?.message ?? "The terms are not valid.", issues);

    const createdAt = deps.now();
    const id = deps.newId();

    for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt += 1) {
      const slug = buildSlug(input.title, deps.randomSuffix());
      const values: NewOfferRow = {
        id,
        startupId: startup.id,
        slug,
        status: "draft",
        title: input.title,
        productUrl: input.product_url,
        objective: input.objective,
        deliverableType: input.deliverable_type,
        audienceProblem: input.audience_problem,
        mustShow: input.must_show,
        noGo: input.no_go,
        angleCards: input.angle_cards,
        contentFormats: input.content_formats,
        targetRegions: input.target_regions,
        targetLanguages: input.target_languages,
        platforms: input.platforms,
        minFollowers: input.min_followers,
        followerMinIsRequired: input.follower_min_is_required,
        beginnerFriendly: input.beginner_friendly,
        usageRights: input.usage_rights,
        terms: input.terms,
        measurementDays: input.measurement_days,
        attributionDays: input.attribution_days,
        slotsTotal: input.slots_total,
        slotsFilled: 0,
        requireDraftLink: input.require_draft_link,
        linkMode: input.link_mode,
        commercialSource: input.commercial_source,
        // Set from the clock, not the database default: the list cursor compares to the
        // millisecond, so created_at must not carry microseconds.
        createdAt,
      };
      try {
        await repo.insertOffer(values, {
          actorUserId: userId,
          action: "offer.create",
          entityType: "offer",
          entityId: id,
          before: null,
          after: { status: "draft", slug },
          requestId,
        });
        return ok({ id, status: "draft", slug, summary: describeTerms(input.terms) });
      } catch (error) {
        if (error instanceof UniqueViolation && error.constraint.includes("slug")) continue;
        throw error;
      }
    }
    return fail("internal_error", "Could not create a unique link for this offer. Try again.");
  }

  async function readOffer(userId: string | null, slug: string) {
    const row = await repo.findOfferBySlug(slug);
    if (!row) return fail("not_found", "Offer not found.");
    const user = userId === null ? null : { id: userId };
    const resource = { ownerUserId: row.startup.ownerUserId, status: row.offer.status as OfferStatus };
    if (!can(user, "offer:read", resource)) return fail("not_found", "Offer not found.");
    const isOwner = user !== null && user.id === row.startup.ownerUserId;
    if (!isOwner && deps.boardEnabled && !deps.boardEnabled()) return fail("not_found", "Offer not found.");
    return ok(isOwner ? toOwnerOffer(row) : toPublicOffer(row));
  }

  async function listOffers(filters: ListFilters, cursor: Cursor | null, limit: number): Promise<ServiceResult<OfferPage>> {
    const rows = await repo.listLiveOffers(filters, cursor, limit + 1);
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    const hasMore = rows.length > limit && last !== undefined;
    return ok({
      items: page.map((row) => toPublicOffer(row)),
      next_cursor: hasMore ? encodeCursor({ createdAt: last.offer.createdAt, id: last.offer.id }) : null,
    });
  }

  async function publishOffer(userId: string, offerId: string, requestId: string): Promise<ServiceResult<PublishedOffer>> {
    const row = await repo.findOfferById(offerId);
    if (!row) return fail("not_found", "Offer not found.");

    const user = { id: userId };
    const resource = { ownerUserId: row.startup.ownerUserId, status: row.offer.status as OfferStatus };
    // Not allowed to see it: 404, as the PRD defines ("missing or not visible to you").
    // Allowed to see it but not to publish it: 403.
    if (!can(user, "offer:read", resource)) return fail("not_found", "Offer not found.");
    if (!can(user, "offer:publish", resource)) return fail("forbidden", "Only the offer's owner can publish it.");

    // The state machine decides whether publishing is legal from this status (PRD 10.5.1).
    if (!allowedEvents(offerMachine, resource.status).includes("publish_free")) {
      return fail("state_conflict", `An offer that is ${resource.status} cannot be published.`, {
        allowed: allowedActions(resource.status),
      });
    }

    // R3 (ADR-004): a draft may be saved with these still empty; publishing needs all of them.
    const missing = missingToPublish(row.offer);
    const deliverableType = row.offer.deliverableType;
    if (missing.length > 0 || deliverableType === null) {
      const details: ValidationDetail[] = missing.map((field) => ({
        field,
        rule: "required",
        message: `${field} is required to publish.`,
      }));
      return fail("validation_error", details[0]?.message ?? "The offer is not complete.", details);
    }

    const parsed = termsSchema.safeParse(row.offer.terms);
    if (!parsed.success) {
      return fail("validation_error", "The offer's terms are not valid.", issuesToDetails(parsed.error));
    }
    const terms: Terms = parsed.data;
    const issues = validateOfferTerms({
      terms,
      deliverableType,
      commercialSource: row.offer.commercialSource,
    });
    if (issues.length > 0) return fail("validation_error", issues[0]?.message ?? "The terms are not valid.", issues);

    if (hasCommercialLadder(terms)) return fail("validation_error", "Verify a commercial source before publishing.", [{ field: "commercial_source", rule: "not_verified", message: "Verify a commercial source before publishing." }]);

    // Guard "pixel verified if conversion bonus" (PRD 10.5.1).
    const pixelVerified = !hasConversionBonus(terms) || (await repo.isPixelVerified(row.startup.id));
    if (!pixelVerified) {
      const detail: ValidationDetail = {
        field: "pixel",
        rule: "not_verified",
        message: "Install and verify the tracking pixel before you publish an offer with a conversion bonus.",
      };
      return fail("validation_error", detail.message, [detail]);
    }

    if (deps.passes) {
      // ADR-035: a Campaign Pass (bound to this offer now) or an active Founding Annual Pass. No
      // listing clock and no free listing. Nothing is changed when the check fails.
      const entitled = await deps.passes.checkPublish(row.startup.id, { id: row.offer.id, slotsTotal: row.offer.slotsTotal });
      if (!entitled.ok) return entitled;
      const passVerdict = transitionOffer(resource.status, "publish_free", "founder", {
        termsValid: true,
        noPaymentNeeded: true,
        pixelVerifiedIfConversionBonus: true,
      });
      if (!passVerdict.ok) {
        return fail("state_conflict", `An offer that is ${resource.status} cannot be published.`, { allowed: allowedActions(resource.status) });
      }
      const done = await deps.passes.publishUnderPass({
        offerId: row.offer.id,
        from: passVerdict.from,
        to: passVerdict.to,
        campaignPassId: entitled.value.campaignPassId,
        userId,
        requestId,
      });
      if (!done) {
        const current: OfferWithStartup | null = await repo.findOfferById(offerId);
        const status = (current?.offer.status ?? resource.status) as OfferStatus;
        return fail("state_conflict", "The offer changed while it was being published. Check its status and try again.", {
          allowed: allowedActions(status),
        });
      }
      return ok({ status: "live", founding_partner_number: row.startup.foundingPartnerNumber });
    }

    // Guard "free slot claimed or no payment needed". A startup's first listing is free
    // while the founding cohort has room (C-01). A startup that already holds a founding
    // number but has not used its free listing (an earlier publish was interrupted) keeps it.
    let foundingNumber = row.startup.foundingPartnerNumber;
    let freeListing: boolean;
    if (foundingNumber !== null) {
      freeListing = !(await repo.hasFoundingListing(row.startup.id));
    } else {
      foundingNumber = await repo.claimFoundingNumber(row.startup.id, FOUNDING_COHORT_SIZE);
      freeListing = foundingNumber !== null;
    }

    if (!freeListing || foundingNumber === null) {
      // draft -> pending_payment needs a Polar checkout, which does not exist yet. Nothing
      // is changed, so the offer stays a draft and nothing is left half done.
      return fail("payment_required", "This listing needs payment.", undefined, { amount_cents: LISTING_PRICE_CENTS });
    }

    const verdict = transitionOffer(resource.status, "publish_free", "founder", {
      termsValid: true,
      noPaymentNeeded: true,
      pixelVerifiedIfConversionBonus: true,
    });
    if (!verdict.ok) {
      return fail("state_conflict", `An offer that is ${resource.status} cannot be published.`, {
        allowed: allowedActions(resource.status),
      });
    }

    const startsAt = deps.now();
    const endsAt = new Date(startsAt.getTime() + LISTING_DAYS * DAY_MS);
    const published = await repo.publishOffer({
      offerId: row.offer.id,
      listingStartsAt: startsAt,
      listingEndsAt: endsAt,
      isFoundingListing: true,
      audit: {
        actorUserId: userId,
        action: "offer.transition",
        entityType: "offer",
        entityId: row.offer.id,
        before: { status: verdict.from },
        after: {
          status: verdict.to,
          is_founding_listing: true,
          founding_partner_number: foundingNumber,
          listing_ends_at: endsAt.toISOString(),
        },
        requestId,
      },
    });
    if (!published) {
      const current: OfferWithStartup | null = await repo.findOfferById(offerId);
      const status = (current?.offer.status ?? resource.status) as OfferStatus;
      return fail("state_conflict", "The offer changed while it was being published. Check its status and try again.", {
        allowed: allowedActions(status),
      });
    }
    return ok({ status: "live", founding_partner_number: foundingNumber });
  }

  return { createOffer, readOffer, listOffers, publishOffer };
}

export type OfferService = ReturnType<typeof createOfferService>;
