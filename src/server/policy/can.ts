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

export function can(user: PolicyUser | null, action: "offer:create"): boolean;
export function can(user: PolicyUser | null, action: Exclude<OfferAction, "offer:create">, resource: OfferResource): boolean;
export function can(user: PolicyUser | null, action: OfferAction, resource?: OfferResource): boolean {
  switch (action) {
    case "offer:create":
      // Any signed-in user may start a draft. Needing a startup is a precondition the
      // service checks, not a permission.
      return user !== null;

    case "offer:read": {
      if (!resource) return false;
      // Owner: read their own offer in every status. Everyone else, signed in or not
      // (visitors included), reads only a live offer. The PRD says drafts are private to
      // the owner and live offers are public; it is silent on pending_payment, paused,
      // filled, expired and closed (OQ-08), so those stay owner-only.
      if (user !== null && user.id === resource.ownerUserId) return true;
      return resource.status === "live";
    }

    case "offer:publish":
      // Only the owner (PRD 10.6.2: "Owner").
      return resource !== undefined && user !== null && user.id === resource.ownerUserId;

    default:
      return false;
  }
}
