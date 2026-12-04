import { isHttpsUrl } from "@/components/flows/offer-builder/offer-validation";
import { APPLY_LIMITS } from "./apply-limits";
import { APPLY_FIELD_ORDER, type ApplyDraft, type ApplyField } from "./apply-draft";

export type ApplyErrorKey = "ap.err.angle" | "ap.err.angle.max" | "ap.err.use" | "ap.err.link" | "ap.err.terms";

export type ApplyErrors = Partial<Record<ApplyField, ApplyErrorKey>>;

// UX only. The server revalidates with the same rules (AGENTS.md section 4.4, FES-001 ER-14).
export function validateApplication(draft: ApplyDraft): ApplyErrors {
  const errors: ApplyErrors = {};
  const angle = draft.angle.trim().length;
  if (angle < APPLY_LIMITS.ANGLE_MIN) errors.angle = "ap.err.angle";
  else if (angle > APPLY_LIMITS.ANGLE_MAX) errors.angle = "ap.err.angle.max";
  if (draft.productUse === null) errors.productUse = "ap.err.use";
  const link = draft.link.trim();
  if (link.length > APPLY_LIMITS.LINK_MAX || !isHttpsUrl(link)) errors.link = "ap.err.link";
  if (!draft.termsAccepted) errors.terms = "ap.err.terms";
  return errors;
}

export function firstInvalidApplyField(errors: ApplyErrors): ApplyField | null {
  return APPLY_FIELD_ORDER.find((field) => errors[field] !== undefined) ?? null;
}
