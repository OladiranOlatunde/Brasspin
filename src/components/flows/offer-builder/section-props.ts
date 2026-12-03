import { OFFER_BUILDER_COPY } from "@/components/copy/offer-builder";
import type { OfferDraft, OfferField } from "./offer-draft";
import type { OfferErrors } from "./offer-validation";

export type SectionProps = {
  draft: OfferDraft;
  errors: OfferErrors;
  isVisible: (field: OfferField) => boolean;
  onChange: (patch: Partial<OfferDraft>) => void;
  onBlur: (field: OfferField) => void;
  todayIso: string;
};

// The DOM id the first control of a field gets, so a failed submit can move focus to it (FES-001 DR-42).
export function fieldDomId(field: OfferField): string {
  return `ob-${field}`;
}

// An error shows only once the field was touched or a submit was tried (DR-42).
export function fieldError(props: Pick<SectionProps, "errors" | "isVisible">, field: OfferField): string | undefined {
  const key = props.errors[field];
  return key !== undefined && props.isVisible(field) ? OFFER_BUILDER_COPY[key] : undefined;
}
