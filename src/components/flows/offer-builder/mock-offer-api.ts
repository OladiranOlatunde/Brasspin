import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import type { OfferDraft } from "./offer-draft";
import { validateOffer, type OfferErrors } from "./offer-validation";

// Stand-in for the REST endpoints under /api/v1 (founder ruling: writes go through REST; none exist yet).
// Nothing here is saved or published. Replace this module with fetch calls when backend ships them.
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: OfferErrors; message: string };

export const MOCK_USER_ID = "sample-user";
export const MOCK_DRAFT_ID = "sample-draft";

const MOCK_LATENCY_MS = 400;

function later<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), MOCK_LATENCY_MS);
  });
}

export function mockSaveDraft(): Promise<ApiResult<{ savedAt: number }>> {
  return later({ ok: true, data: { savedAt: Date.now() } });
}

// The server revalidates with the same rules as the client (FES-001 ER-14).
export function mockPublishOffer(draft: OfferDraft, todayIso: string): Promise<ApiResult<{ slug: string }>> {
  const errors = validateOffer(draft, todayIso);
  if (Object.keys(errors).length > 0) {
    return later({ ok: false, errors, message: copy["ob.publish.error"] });
  }
  return later({ ok: true, data: { slug: "sample-offer" } });
}
