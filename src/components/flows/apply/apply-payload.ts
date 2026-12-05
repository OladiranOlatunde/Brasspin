import type { ApplyDraft, ActiveDealBand, Platform, UsesProduct } from "./apply-draft";
import { filledLinks, type ApplyContext } from "./apply-validation";

// The body of POST /api/v1/offers/{offer}/applications (PRD 10.6.3, US-04). Keys are snake_case as the endpoint
// expects. The server rejects any key not listed, so only these are ever sent. `platform` and `uses_product`
// are validated before this is called; the function itself assumes a draft that passed `validateApplication`.
export type ApplyPayload = {
  pitch: string;
  angle_index: number | null;
  uses_product: UsesProduct;
  uses_note: string | null;
  work_links: string[];
  platform: Platform;
  handle: string;
  active_deals_self_reported: ActiveDealBand | null;
  comprehension_note: string | null;
  formats: string[];
  audience_countries: string[];
  display_name?: string;
  adult_attested?: true;
};

const blankToNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

export function toApplyPayload(draft: ApplyDraft, context: ApplyContext): ApplyPayload | null {
  if (draft.usesProduct === null || draft.platform === null) return null;
  return {
    pitch: draft.pitch.trim(),
    angle_index: draft.angleIndex,
    uses_product: draft.usesProduct,
    uses_note: blankToNull(draft.usesNote),
    work_links: filledLinks(draft),
    platform: draft.platform,
    handle: draft.handle.trim().replace(/^@/, "").toLowerCase(),
    active_deals_self_reported: draft.activeDeals,
    comprehension_note: blankToNull(draft.comprehensionNote),
    formats: [...draft.formats],
    audience_countries: draft.audienceCountries.map((country) => country.trim().toUpperCase()),
    ...(context.firstApplication ? { display_name: draft.displayName.trim(), adult_attested: true as const } : {}),
  };
}
