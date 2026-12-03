import { describe, expect, it } from "vitest";
import { OFFER_STATUSES } from "@/server/domain/enums";
import { describeMachine, type Expected } from "@/server/domain/states/matrix.test-utils";
import { offerMachine, transitionOffer } from "@/server/domain/states/offer";

// Transcribed from PRD 10.5.1 (diagram and table). Not read from the machine.
const EXPECTED: Expected[] = [
  { event: "publish_free", from: ["draft"], to: "live", actors: ["founder"], guards: ["termsValid", "noPaymentNeeded", "pixelVerifiedIfConversionBonus"] },
  { event: "publish_paid", from: ["draft"], to: "pending_payment", actors: ["founder"], guards: ["termsValid", "noFreeSlot"] },
  { event: "payment_confirmed", from: ["pending_payment"], to: "live", actors: ["webhook"], guards: ["paymentEventVerified", "paymentAmountMatchesListingPrice"] },
  { event: "checkout_expired", from: ["pending_payment"], to: "draft", actors: ["tick"], guards: ["checkoutExpiryElapsed"] },
  { event: "pause", from: ["live"], to: "paused", actors: ["founder", "operator", "webhook"], guards: [] },
  { event: "resume", from: ["paused"], to: "live", actors: null, guards: [] },
  { event: "fill", from: ["live"], to: "filled", actors: ["system"], guards: ["allSlotsFilled"] },
  { event: "expire", from: ["live", "filled"], to: "expired", actors: ["tick"], guards: ["listingEnded", "hasApplicationsOrExtensionUsed"] },
  { event: "extend", from: ["live"], to: "live", actors: ["tick"], guards: ["listingEnded", "noApplications", "extensionNotUsed"] },
  { event: "close", from: ["live", "paused", "filled"], to: "closed", actors: ["founder"], guards: [] },
];

// The PRD draws no exit from these (gaps G-OFFER-2 and G-OFFER-3).
describeMachine(offerMachine, EXPECTED, ["expired", "closed"]);

describe("offer transitions through the public function", () => {
  it("publishes a draft as live when a free slot is available", () => {
    const result = transitionOffer("draft", "publish_free", "founder", {
      termsValid: true,
      noPaymentNeeded: true,
      pixelVerifiedIfConversionBonus: true,
    });
    expect(result).toMatchObject({ ok: true, to: "live" });
  });

  it("sends a draft to pending_payment when there is no free slot", () => {
    const result = transitionOffer("draft", "publish_paid", "founder", { termsValid: true, noFreeSlot: true });
    expect(result).toMatchObject({ ok: true, to: "pending_payment" });
  });

  it("does not let the founder mark a pending offer live; only the webhook can", () => {
    const result = transitionOffer("pending_payment", "payment_confirmed", "founder", {
      paymentEventVerified: true,
      paymentAmountMatchesListingPrice: true,
    });
    expect(result).toMatchObject({ ok: false, reason: "actor_not_allowed" });
  });

  it("refuses a webhook payment whose amount does not match the listing price", () => {
    const result = transitionOffer("pending_payment", "payment_confirmed", "webhook", {
      paymentEventVerified: true,
      paymentAmountMatchesListingPrice: false,
    });
    expect(result).toMatchObject({ ok: false, reason: "guard_failed", failedGuards: ["paymentAmountMatchesListingPrice"] });
  });

  it("extends a live offer with no applications, and keeps it live", () => {
    const result = transitionOffer("live", "extend", "tick", {
      listingEnded: true,
      noApplications: true,
      extensionNotUsed: true,
    });
    expect(result).toMatchObject({ ok: true, from: "live", to: "live" });
  });

  it("does not extend a second time", () => {
    const result = transitionOffer("live", "extend", "tick", {
      listingEnded: true,
      noApplications: true,
      extensionNotUsed: false,
    });
    expect(result).toMatchObject({ ok: false, reason: "guard_failed" });
  });

  it("lists valid events in the 409 payload when a transition is refused", () => {
    const result = transitionOffer("closed", "resume", "founder");
    expect(result).toMatchObject({ ok: false, reason: "no_transition", allowed: [] });
    const fromLive = transitionOffer("live", "publish_free", "founder");
    expect(fromLive).toMatchObject({ ok: false, reason: "no_transition" });
    if (!fromLive.ok) expect([...fromLive.allowed].sort()).toEqual(["close", "expire", "extend", "fill", "pause"]);
  });

  it("covers every offer status the schema allows", () => {
    expect([...offerMachine.states]).toEqual([...OFFER_STATUSES]);
  });
});
