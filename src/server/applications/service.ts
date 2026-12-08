import type { PassService } from "@/server/passes/service";
import { TERMS_CONFIRM_HOURS } from "@/config/constants";
import type { AcceptInput, ApplyInput } from "@/server/domain/application-input";
import type { ApplicationStatus, OfferStatus } from "@/server/domain/enums";
import { issuesToDetails, type ValidationDetail } from "@/server/domain/offer-input";
import { applicationMachine, DEAL_INITIAL_STATE, transitionApplication, transitionOffer } from "@/server/domain/states";
import { unverifiedSourceIssues } from "@/server/domain/settlement/verified-source";
import { termsSchema, validateOfferTerms } from "@/server/domain/terms";
import { freezeTerms } from "@/server/domain/terms-hash";
import type { ApiErrorCode } from "@/server/http/error-response";
import { can } from "@/server/policy/can";
import { UniqueViolation } from "@/server/offers/repository";
import { slugify } from "@/server/offers/slug";
import type {
  ApplicationContext,
  ApplicationRepository,
  ApplicationRow,
  CreateApplication,
} from "@/server/applications/repository";

export type ServiceFailure = {
  ok: false;
  code: ApiErrorCode;
  message: string;
  details?: unknown;
  extra?: Record<string, unknown>;
};
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export type ApplicationServiceDeps = {
  repo: ApplicationRepository;
  now: () => Date;
  newId: () => string;
  randomSuffix: () => string;
  // Passes (ADR-035): accepting an application creates a deal, so the founder needs an entitlement now.
  passes?: Pick<PassService, "checkDeal">;
};

export type ApplicationView = { application_id: string; status: ApplicationStatus };
export type Applied = { view: ApplicationView; created: boolean };
// `deliverables` is empty until the creator confirms the terms: tracking links belong to the
// confirmed deal (US-05), and that step is not built yet.
export type Accepted = { deal_id: string; terms_hash: string; deliverables: never[]; created: boolean };

// PRD 10.5.2: an application starts as `submitted`.
const APPLICATION_INITIAL: ApplicationStatus = "submitted";

const ATTEMPTS = 5;
const HOUR_MS = 60 * 60 * 1000;
const HANDLE_BASE_MAX = 25;

const fail = (
  code: ApiErrorCode,
  message: string,
  details?: unknown,
  extra?: Record<string, unknown>,
): ServiceFailure => ({ ok: false, code, message, details, extra });

const ok = <T>(value: T): ServiceResult<T> => ({ ok: true, value });

const invalid = (field: string, rule: string, message: string): ServiceFailure =>
  fail("validation_error", message, [{ field, rule, message } satisfies ValidationDetail]);

// The action names a 409 lists in `details.allowed` (PRD 10.6.1): the founder's decisions only.
const ACTION_BY_EVENT: Record<string, string> = { accept: "accept", decline: "decline" };

export function allowedApplicationActions(status: ApplicationStatus): string[] {
  const actions = applicationMachine.transitions
    .filter(
      (transition) =>
        transition.from.includes(status) &&
        (transition.actors === null || transition.actors.includes("founder")) &&
        ACTION_BY_EVENT[transition.event] !== undefined,
    )
    .map((transition) => ACTION_BY_EVENT[transition.event] as string);
  return [...new Set(actions)];
}

// A public handle: 3 to 30 of a-z, 0-9 and hyphen (the CHECK on creators.handle). The display
// name is the base; a short or taken base gets a random suffix.
function handleCandidate(displayName: string, attempt: number, suffix: string): string {
  const base = slugify(displayName, "creator").slice(0, HANDLE_BASE_MAX).replace(/-+$/g, "");
  return attempt === 0 && base.length >= 3 ? base : `${base}-${suffix}`;
}

export function createApplicationService(deps: ApplicationServiceDeps) {
  const { repo } = deps;

  const viewOf = (row: ApplicationRow): ApplicationView => ({
    application_id: row.id,
    status: row.status as ApplicationStatus,
  });

  async function applyToOffer(
    userId: string,
    offerId: string,
    input: ApplyInput,
    requestId: string,
  ): Promise<ServiceResult<Applied>> {
    const row = await repo.findOfferWithStartup(offerId);
    if (!row) return fail("not_found", "Offer not found.");
    const { offer, startup } = row;
    const status = offer.status as OfferStatus;

    // An offer that was never public is not visible to anyone but its owner: 404, so its id
    // cannot be probed. Once public it stays "found", and a closed one is a 409 (US-04 edge
    // case: "This offer just closed").
    const owner = { offerOwnerUserId: startup.ownerUserId };
    if (userId !== owner.offerOwnerUserId && (status === "draft" || status === "pending_payment")) {
      return fail("not_found", "Offer not found.");
    }
    if (!can({ id: userId }, "application:create", owner)) {
      return fail("forbidden", "You cannot apply to your own offer.");
    }

    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const creator = await repo.findCreatorByUser(userId);

      // A repeat is not an error: the PRD returns the existing application with 200, even if the
      // offer has filled or closed since.
      if (creator) {
        const existing = await repo.findApplicationByOfferAndCreator(offer.id, creator.id);
        if (existing) return ok({ view: viewOf(existing), created: false });
      }

      if (status !== "live") {
        return fail("state_conflict", "This offer just closed.", { allowed: [] });
      }
      if (offer.slotsTotal === null || offer.platforms === null) {
        return fail("state_conflict", "This offer is not ready for applications.", { allowed: [] });
      }
      if (offer.slotsFilled >= offer.slotsTotal) {
        return fail("state_conflict", "All spots are filled.", { allowed: [] });
      }
      if (!offer.platforms.includes(input.platform)) {
        return invalid("platform", "not_offered", "This offer is not looking for that platform.");
      }
      // "Which angle I would take": one of the founder's cards, or null for "my own".
      if (input.angle_index !== null && input.angle_index >= offer.angleCards.length) {
        return invalid("angle_index", "not_offered", "This offer has no such angle.");
      }

      // The channel or handle the creator applies with. A handle on a platform belongs to one
      // creator (PRD EC-41): somebody else's is refused, the creator's own is reused.
      const claimed = await repo.findSocialAccount(input.platform, input.handle);
      if (claimed && claimed.creatorId !== creator?.id) {
        return fail("state_conflict", "Already claimed. Contact support.", [
          { field: "handle", rule: "claimed", message: "Already claimed. Contact support." } satisfies ValidationDetail,
        ]);
      }

      const createdAt = deps.now();
      const applicationId = deps.newId();
      let newCreator: CreateApplication["newCreator"] = null;
      let newProfileId: string | null = null;

      if (!creator) {
        newProfileId = deps.newId();
        // The creator profile is made on the first application (US-04), so the details it needs
        // are needed now. The display name is asked for because a magic-link account has none, and an
        // email address must never become a public name.
        if (input.display_name === null) {
          return invalid("display_name", "required", "Add the name you want founders to see.");
        }
        const attested = await repo.findAdultAttestedAt(userId);
        if (attested === null && input.adult_attested !== true) {
          return invalid("adult_attested", "required", "You must confirm you are 18 or older.");
        }
        newCreator = {
          row: {
            id: newProfileId,
            userId,
            handle: handleCandidate(input.display_name, attempt, deps.randomSuffix()),
            displayName: input.display_name,
            createdAt,
          },
          adultAttestedAt: attested ?? createdAt,
        };
      }

      const creatorId = creator?.id ?? newProfileId;
      if (creatorId === null) return fail("internal_error", "Could not save your application. Try again.");
      const socialAccount = claimed
        ? { existingId: claimed.id }
        : {
            row: {
              id: deps.newId(),
              creatorId,
              platform: input.platform,
              handle: input.handle,
              verification: "self_reported",
              createdAt,
            },
          };

      try {
        const created = await repo.createApplication({
          application: {
            id: applicationId,
            offerId: offer.id,
            creatorId,
            pitch: input.pitch,
            usesProduct: input.uses_product,
            usesNote: input.uses_note,
            workLinks: input.work_links,
            platform: input.platform,
            socialAccountId: "existingId" in socialAccount ? socialAccount.existingId : socialAccount.row.id,
            angleIndex: input.angle_index,
            activeDealsSelfReported: input.active_deals_self_reported,
            comprehensionNote: input.comprehension_note,
            status: APPLICATION_INITIAL,
            createdAt,
          },
          newCreator,
          socialAccount,
          profile: {
            formats: input.formats,
            audienceCountries: input.audience_countries,
            activeDealsBand: input.active_deals_self_reported,
          },
          audit: [
            ...(newCreator && newProfileId !== null
              ? [
                  {
                    actorUserId: userId,
                    action: "creator.create",
                    entityType: "creator" as const,
                    entityId: newProfileId,
                    before: null,
                    after: { handle: newCreator.row.handle },
                    requestId,
                  },
                ]
              : []),
            {
              actorUserId: userId,
              action: "application.create",
              entityType: "application" as const,
              entityId: applicationId,
              before: null,
              after: { status: APPLICATION_INITIAL, offer_id: offer.id },
              requestId,
            },
          ],
        });
        return ok({ view: viewOf(created), created: true });
      } catch (error) {
        if (!(error instanceof UniqueViolation)) throw error;
        // A taken handle, a parallel first application by the same user, or a parallel second
        // click on Apply: look again, with a new suffix, and return the existing application if
        // one has appeared.
        continue;
      }
    }
    return fail("internal_error", "Could not save your application. Try again.");
  }

  // Resolves who is asking. Not allowed to see it: 404 ("missing or not visible to you", PRD
  // 10.6.1). Allowed to see it but not to decide it (the applicant): 403.
  async function loadForDecision(userId: string, applicationId: string): Promise<ServiceResult<ApplicationContext>> {
    const context = await repo.findApplicationContext(applicationId);
    if (!context) return fail("not_found", "Application not found.");
    const resource = { offerOwnerUserId: context.startup.ownerUserId, applicantUserId: context.applicantUserId };
    if (!can({ id: userId }, "application:read", resource)) return fail("not_found", "Application not found.");
    if (!can({ id: userId }, "application:decide", resource)) {
      return fail("forbidden", "Only the offer's owner can decide an application.");
    }
    return ok(context);
  }

  async function acceptApplication(
    userId: string,
    applicationId: string,
    input: AcceptInput,
    requestId: string,
  ): Promise<ServiceResult<Accepted>> {
    const loaded = await loadForDecision(userId, applicationId);
    if (!loaded.ok) return loaded;
    const { application, offer, startup, deal } = loaded.value;
    const status = application.status as ApplicationStatus;

    // Double click: idempotent by application (PRD US-05). The same deal comes back, nothing new
    // is written.
    if (status === "accepted" && deal) {
      return ok({ deal_id: deal.id, terms_hash: deal.termsHash, deliverables: [], created: false });
    }

    const verdict = transitionApplication(status, "accept", "founder");
    if (!verdict.ok) {
      return fail("state_conflict", `An application that is ${status} cannot be accepted.`, {
        allowed: allowedApplicationActions(status),
      });
    }

    // Slots are respected (US-05): nothing changes when the offer is full. The state machine
    // decides whether the offer can take another deal; this is the same check the SQL makes.
    const offerStatus = offer.status as OfferStatus;
    // R3: a null slots_total is a draft (409). A null deliverable_type or terms is a validation
    // error (422), reported below, and neither changes anything.
    if (offer.slotsTotal === null) {
      return fail("state_conflict", "This offer is not ready for acceptance.", { allowed: [] });
    }
    if (deps.passes) {
      const entitled = await deps.passes.checkDeal({ startupId: startup.id, offerId: offer.id, slotsTotal: offer.slotsTotal, slotsFilled: offer.slotsFilled });
      if (!entitled.ok) return entitled;
    }
    if (offer.slotsFilled >= offer.slotsTotal) return fail("state_conflict", "All spots are filled.", { allowed: [] });
    if (offerStatus !== "live") return fail("state_conflict", "This offer is not open for new creators.", { allowed: [] });

    // The terms about to be frozen must be settleable, because a statement computed from invalid
    // terms is refused (US-10). validateOfferTerms is the one validator, also used at publish.
    if (offer.deliverableType === null) {
      return fail("validation_error", "The offer's terms are not valid.", [
        { field: "deliverable_type", rule: "required", message: "The offer has no deliverable type." },
      ]);
    }
    const parsed = termsSchema.safeParse(offer.terms);
    if (!parsed.success) {
      return fail("validation_error", "The offer's terms are not valid.", issuesToDetails(parsed.error));
    }
    const issues = validateOfferTerms({
      terms: parsed.data,
      deliverableType: offer.deliverableType,
      commercialSource: offer.commercialSource,
    });
    // Founder ruling (8 Dec 2026, OQ-S4): no deal is created on terms that pay on a metric with no
    // verified source. Listed first so the stable rule is always in the answer.
    const blocked = [...unverifiedSourceIssues(parsed.data), ...issues];
    if (blocked.length > 0) return fail("validation_error", blocked[0]?.message ?? "The terms are not valid.", blocked);

    // Promo code per creator (US-05): asked for when the offer uses them, and unique among the
    // founder's deals. Blocked with the conflicting deal named.
    if (offer.usesPromoCodes && input.promo_code === null) {
      return invalid("promo_code", "required", "Enter the promo code you created for this creator.");
    }
    if (!offer.usesPromoCodes && input.promo_code !== null) {
      return invalid("promo_code", "not_used", "This offer does not use promo codes.");
    }
    const promoConflict = (conflictingDealId: string) =>
      fail(
        "validation_error",
        "That promo code is already used on another of your deals.",
        [{ field: "promo_code", rule: "taken", message: "That promo code is already used on another of your deals." }],
        { conflicting_deal_id: conflictingDealId },
      );
    if (input.promo_code !== null) {
      const conflict = await repo.findDealByPromo(startup.id, input.promo_code);
      if (conflict) return promoConflict(conflict.dealId);
    }

    const fill = transitionOffer(offerStatus, "fill", "system", { allSlotsFilled: true });
    if (!fill.ok) return fail("internal_error", "The offer cannot take another creator.");

    const frozen = freezeTerms(parsed.data);
    const acceptedAt = deps.now();
    const dealId = deps.newId();

    let accepted: { dealId: string } | null;
    try {
      accepted = await repo.acceptApplication({
        applicationId: application.id,
        applicationFrom: verdict.from,
        applicationTo: verdict.to,
        offerId: offer.id,
        offerFrom: fill.from,
        offerFilledTo: fill.to,
        dealId,
        dealStatus: DEAL_INITIAL_STATE.applicationAccepted,
        startupId: startup.id,
        creatorId: application.creatorId,
        termsSnapshot: frozen.snapshot,
        termsHash: frozen.hash,
        canonVersion: frozen.canonVersion,
        measurementDays: offer.measurementDays,
        attributionDays: offer.attributionDays,
        promoCode: input.promo_code,
        linkMode: offer.linkMode,
        acceptedAt,
        confirmBy: new Date(acceptedAt.getTime() + TERMS_CONFIRM_HOURS * HOUR_MS),
        actorUserId: userId,
        requestId,
      });
    } catch (error) {
      if (error instanceof UniqueViolation && error.constraint.includes("promo")) {
        // Lost a race with another accept that used the same code. Name the winner if we can.
        const conflict = input.promo_code === null ? null : await repo.findDealByPromo(startup.id, input.promo_code);
        return promoConflict(conflict?.dealId ?? "");
      }
      throw error;
    }
    if (accepted) {
      return ok({ deal_id: accepted.dealId, terms_hash: frozen.hash, deliverables: [], created: true });
    }

    // Nothing changed: someone got there first. Say what the situation is now.
    const now = await repo.findApplicationContext(applicationId);
    if (now?.application.status === "accepted" && now.deal) {
      return ok({ deal_id: now.deal.id, terms_hash: now.deal.termsHash, deliverables: [], created: false });
    }
    if (now && now.offer.slotsTotal !== null && now.offer.slotsFilled >= now.offer.slotsTotal) {
      return fail("state_conflict", "All spots are filled.", { allowed: [] });
    }
    const current = (now?.application.status ?? status) as ApplicationStatus;
    return fail("state_conflict", "The application changed while it was being accepted. Check its status and try again.", {
      allowed: allowedApplicationActions(current),
    });
  }

  async function declineApplication(
    userId: string,
    applicationId: string,
    requestId: string,
  ): Promise<ServiceResult<ApplicationView>> {
    const loaded = await loadForDecision(userId, applicationId);
    if (!loaded.ok) return loaded;
    const { application } = loaded.value;
    const status = application.status as ApplicationStatus;

    // Double click: declining a declined application is the same answer.
    if (status === "declined") return ok(viewOf(application));

    const verdict = transitionApplication(status, "decline", "founder");
    if (!verdict.ok) {
      return fail("state_conflict", `An application that is ${status} cannot be declined.`, {
        allowed: allowedApplicationActions(status),
      });
    }

    const changed = await repo.declineApplication({
      applicationId: application.id,
      from: verdict.from,
      to: verdict.to,
      decidedAt: deps.now(),
      audit: {
        actorUserId: userId,
        action: "application.transition",
        entityType: "application",
        entityId: application.id,
        before: { status: verdict.from },
        after: { status: verdict.to },
        requestId,
      },
    });
    if (!changed) {
      const now = await repo.findApplicationContext(applicationId);
      if (now?.application.status === "declined") return ok(viewOf(now.application));
      const current = (now?.application.status ?? status) as ApplicationStatus;
      return fail("state_conflict", "The application changed while it was being declined. Check its status and try again.", {
        allowed: allowedApplicationActions(current),
      });
    }
    return ok({ application_id: application.id, status: verdict.to });
  }

  return { applyToOffer, acceptApplication, declineApplication };
}

export type ApplicationService = ReturnType<typeof createApplicationService>;
