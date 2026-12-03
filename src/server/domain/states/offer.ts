import { OFFER_STATUSES, type OfferStatus } from "@/server/domain/enums";
import { applyEvent, defineMachine, type Actor, type Transition } from "@/server/domain/states/machine";

// PRD 10.5.1. Transitions are exactly those the PRD draws or tabulates.
export type OfferEvent =
  | "publish_free"
  | "publish_paid"
  | "payment_confirmed"
  | "checkout_expired"
  | "pause"
  | "resume"
  | "fill"
  | "expire"
  | "extend"
  | "close";

export type OfferGuard =
  | "termsValid"
  // "free slot claimed OR no payment needed" (PRD 10.5.1 table), reported as one fact.
  | "noPaymentNeeded"
  | "noFreeSlot"
  | "pixelVerifiedIfConversionBonus"
  | "paymentEventVerified"
  | "paymentAmountMatchesListingPrice"
  | "checkoutExpiryElapsed"
  | "allSlotsFilled"
  | "listingEnded"
  | "hasApplicationsOrExtensionUsed"
  | "noApplications"
  | "extensionNotUsed";

const transitions: readonly Transition<OfferStatus, OfferEvent, OfferGuard>[] = [
  {
    event: "publish_free",
    from: ["draft"],
    to: "live",
    actors: ["founder"],
    guards: ["termsValid", "noPaymentNeeded", "pixelVerifiedIfConversionBonus"],
    source: "PRD 10.5.1: draft --publish(free slot)--> live",
  },
  {
    event: "publish_paid",
    from: ["draft"],
    to: "pending_payment",
    actors: ["founder"],
    guards: ["termsValid", "noFreeSlot"],
    source: "PRD 10.5.1: draft --publish(paid)--> pending_payment",
  },
  {
    event: "payment_confirmed",
    from: ["pending_payment"],
    to: "live",
    actors: ["webhook"],
    guards: ["paymentEventVerified", "paymentAmountMatchesListingPrice"],
    source: "PRD 10.5.1: pending_payment --webhook paid--> live",
  },
  {
    event: "checkout_expired",
    from: ["pending_payment"],
    to: "draft",
    actors: ["tick"],
    guards: ["checkoutExpiryElapsed"],
    source: "PRD 10.5.1: pending_payment --7 days--> draft (checkout expired); tick T14",
  },
  {
    // The PRD names three triggers: founder, operator, refund. A refund arrives as a
    // verified provider webhook (data-model.md section 6).
    event: "pause",
    from: ["live"],
    to: "paused",
    actors: ["founder", "operator", "webhook"],
    guards: [],
    source: "PRD 10.5.1: live --pause (founder|operator|refund)--> paused",
  },
  {
    // The PRD draws `resume` but names no actor (gap G-OFFER-1).
    event: "resume",
    from: ["paused"],
    to: "live",
    actors: null,
    guards: [],
    source: "PRD 10.5.1: paused --resume--> live",
  },
  {
    event: "fill",
    from: ["live"],
    to: "filled",
    actors: ["system"],
    guards: ["allSlotsFilled"],
    source: "PRD 10.5.1: live --slots_filled = slots_total--> filled",
  },
  {
    event: "expire",
    from: ["live", "filled"],
    to: "expired",
    actors: ["tick"],
    guards: ["listingEnded", "hasApplicationsOrExtensionUsed"],
    source: "PRD 10.5.1: live|filled --listing_ends_at passes--> expired; tick T13",
  },
  {
    // live -> live: listing_ends_at += 30 days and extension_used = true are done by
    // the transition function that calls this, using config.
    event: "extend",
    from: ["live"],
    to: "live",
    actors: ["tick"],
    guards: ["listingEnded", "noApplications", "extensionNotUsed"],
    source: "PRD 10.5.1: live --0 applications, extension unused--> live (extended); tick T13",
  },
  {
    event: "close",
    from: ["live", "paused", "filled"],
    to: "closed",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.1: live|paused|filled --founder closes--> closed",
  },
];

export const offerMachine = defineMachine({
  name: "offer",
  states: OFFER_STATUSES,
  transitions,
});

export function transitionOffer(
  status: string,
  event: OfferEvent,
  actor: Actor,
  facts: Partial<Record<OfferGuard, boolean>> = {},
) {
  return applyEvent(offerMachine, status, event, actor, facts);
}
