import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import type { OfferView } from "@/components/offers/offer-types";
import type { OfferDraft } from "./offer-draft";
import { OFFER_LIMITS } from "./offer-limits";

// The startup step (FES-001 F-2) is not built, so the preview names a placeholder startup.
export function draftToOfferView(draft: OfferDraft, slug = "preview"): OfferView {
  const slots = Number.isInteger(draft.slots) && draft.slots >= 1 ? draft.slots : 1;
  return {
    slug,
    startupName: copy["ob.preview.startup"],
    pitch: draft.pitch.trim(),
    payCents: draft.flatPayCents,
    slotsTotal: slots,
    slotsLeft: slots,
    objective: draft.objective,
    deliverableType: draft.deliverableType,
    deliverables: draft.deliverables.map(({ format, quantity, dueDate }) => ({ format, quantity, dueDate })),
    usageRights: draft.usageRights,
    audienceProblem: draft.audienceProblem.trim(),
    mustShow: draft.mustShow.trim(),
    mustAvoid: draft.mustAvoid.trim(),
    paymentDays: OFFER_LIMITS.DEFAULT_PAYMENT_DAYS,
    status: "live",
  };
}
