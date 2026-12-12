import type { OfferStatus } from "@/server/domain/enums";

// The central policy function (PRD 10.10): every route calls it, and nothing else decides
// who may do what. Pure. Row-level security is defence in depth, not a substitute.
// Offer rows of the PRD 10.10 matrix are implemented; anything the PRD does not state is
// denied (default deny).

export type PolicyUser = { id: string };

export type OfferResource = {
  // The user who owns the offer's startup.
  ownerUserId: string;
  status: OfferStatus;
};

export type OfferAction = "offer:create" | "offer:read" | "offer:publish";

export type StartupAction = "startup:write";

// Sending, listing, resending and revoking invites: the founder who owns the offer (ADR-038 2.10).
export type InviteAction = "invite:manage";

// Applying needs only the offer's owner, to keep a founder from applying to their own offer.
export type ApplyResource = { offerOwnerUserId: string };

// An application as the policy sees it: who owns the offer it is for, and who sent it.
export type ApplicationResource = { offerOwnerUserId: string; applicantUserId: string };

export type ApplicationAction = "application:create" | "application:read" | "application:decide";

// A deal as the policy sees it: the creator on it and the founder who owns the offer.
export type DealResource = { creatorUserId: string; founderUserId: string };

export type DealAction = "deal:read" | "deal:confirm" | "deal:mark_paid" | "deliverable:submit" | "deliverable:review";

export function can(user: PolicyUser | null, action: "offer:create" | StartupAction): boolean;
export function can(user: PolicyUser | null, action: InviteAction, resource: Pick<OfferResource, "ownerUserId">): boolean;
export function can(user: PolicyUser | null, action: DealAction, resource: DealResource): boolean;
export function can(user: PolicyUser | null, action: Exclude<OfferAction, "offer:create">, resource: OfferResource): boolean;
export function can(user: PolicyUser | null, action: "application:create", resource: ApplyResource): boolean;
export function can(
  user: PolicyUser | null,
  action: "application:read" | "application:decide",
  resource: ApplicationResource,
): boolean;
export function can(
  user: PolicyUser | null,
  action: OfferAction | StartupAction | ApplicationAction | DealAction | InviteAction,
  resource?: OfferResource | ApplyResource | ApplicationResource | DealResource | Pick<OfferResource, "ownerUserId">,
): boolean {
  switch (action) {
    case "invite:manage": {
      if (user === null || !resource || !("ownerUserId" in resource)) return false;
      return user.id === resource.ownerUserId;
    }

    case "deal:read": {
      // PRD 10.10: a deal is read by its two parties.
      if (user === null || !resource || !("creatorUserId" in resource)) return false;
      return user.id === resource.creatorUserId || user.id === resource.founderUserId;
    }

    case "deliverable:submit": {
      // The creator logs drafts and posts (PRD 10.6.2: "Creator").
      if (user === null || !resource || !("creatorUserId" in resource)) return false;
      return user.id === resource.creatorUserId;
    }

    case "deal:mark_paid": {
      // The founder pays off-platform and says so (PRD 10.5.3: "founder marks paid").
      if (user === null || !resource || !("founderUserId" in resource)) return false;
      return user.id === resource.founderUserId;
    }

    case "deliverable:review": {
      // The founder approves drafts and posts and asks for changes or a fix (PRD 10.6.2: "Founder").
      if (user === null || !resource || !("founderUserId" in resource)) return false;
      return user.id === resource.founderUserId;
    }

    case "deal:confirm": {
      // R22 (ADR-023): only the creator confirms. The founder's agreement is the published offer.
      if (user === null || !resource || !("creatorUserId" in resource)) return false;
      return user.id === resource.creatorUserId;
    }

    case "application:create": {
      // Any signed-in user may apply (US-04: the creator profile is created on the first
      // application), except to their own offer: a founder cannot hire themselves. The PRD does
      // not say this; it is a default that follows from the deal being between two parties.
      if (user === null || !resource || !("offerOwnerUserId" in resource)) return false;
      return user.id !== resource.offerOwnerUserId;
    }

    case "application:read": {
      // PRD 10.10: "Applications for my offer: founder read; creator own only; others none".
      if (user === null || !resource || !("applicantUserId" in resource)) return false;
      return user.id === resource.offerOwnerUserId || user.id === resource.applicantUserId;
    }

    case "application:decide": {
      // Accept and decline are the founder's (PRD 10.6.2: "Owner"). The applicant can read the
      // application but not decide it. Withdraw, which is the creator's, is not built yet.
      if (user === null || !resource || !("applicantUserId" in resource)) return false;
      return user.id === resource.offerOwnerUserId;
    }

    case "startup:write":
      // PRD 10.6.2: "Founder" creates or updates the profile, and F-01 says the founder flag
      // is "set by action". So any signed-in user may, and the first write makes them one. The
      // service only ever touches the caller's own startup, found by their own user id, so
      // there is no resource to check.
      return user !== null;

    case "offer:create":
      // Any signed-in user may start a draft. Needing a startup is a precondition the
      // service checks, not a permission.
      return user !== null;

    case "offer:read": {
      if (!resource || !("status" in resource)) return false;
      // Owner: read their own offer in every status. Everyone else, signed in or not
      // (visitors included), reads only a live offer. The PRD says drafts are private to
      // the owner and live offers are public; it is silent on pending_payment, paused,
      // filled, expired and closed (OQ-08), so those stay owner-only.
      if (user !== null && user.id === resource.ownerUserId) return true;
      return resource.status === "live";
    }

    case "offer:publish":
      // Only the owner (PRD 10.6.2: "Owner").
      return (
        resource !== undefined && "ownerUserId" in resource && user !== null && user.id === resource.ownerUserId
      );

    default:
      return false;
  }
}
