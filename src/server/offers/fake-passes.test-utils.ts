import type { FakeOfferRepository } from "@/server/offers/fake-repository.test-utils";
import type { OfferServiceDeps } from "@/server/offers/service";

// A stand-in for the pass service (ADR-035) in unit tests of offer publishing. The real checks and the
// single-statement publish are proved against Postgres in src/server/passes/service.db.test.ts; this
// only lets the offer service run against the in-memory repository. With `entitled` false it answers
// the same 402 payment_required the pass service gives when there is no pass.
export type FakePassState = { entitled: boolean; loseNextPublish: boolean };

export function fakePasses(repo: FakeOfferRepository, state: FakePassState = { entitled: true, loseNextPublish: false }) {
  const passes: OfferServiceDeps["passes"] = {
    async checkPublish() {
      if (!state.entitled) {
        return { ok: false, code: "payment_required", message: "Publishing needs a pass.", details: { reason: "no_pass", options: [] } };
      }
      return { ok: true, value: { campaignPassId: null } };
    },
    async publishUnderPass(input) {
      const offer = repo.offers.get(input.offerId);
      if (state.loseNextPublish) {
        // Another request changed the offer between the check and the write.
        state.loseNextPublish = false;
        if (offer) repo.offers.set(offer.id, { ...offer, status: "closed" });
        return false;
      }
      if (!offer || offer.status !== input.from) return false;
      repo.offers.set(offer.id, { ...offer, status: "live", isFoundingListing: false, listingStartsAt: null, listingEndsAt: null });
      repo.audit.push({
        actorUserId: input.userId,
        action: "offer.transition",
        entityType: "offer",
        entityId: offer.id,
        before: { status: input.from },
        after: { status: input.to, pass_id: input.campaignPassId },
        requestId: input.requestId,
      });
      return true;
    },
  };
  return { passes, state };
}
