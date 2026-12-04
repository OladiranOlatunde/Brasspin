import { isHttpsUrl } from "@/components/flows/offer-builder/offer-validation";
import { APPLY_LIMITS } from "./apply-limits";
import { APPLY_FIELD_ORDER, type ApplyDraft, type ApplyField } from "./apply-draft";

export type ApplyErrorKey =
  | "ap.err.pitch"
  | "ap.err.pitch.max"
  | "ap.err.use"
  | "ap.err.platform"
  | "ap.err.note.max"
  | "ap.err.link"
  | "ap.err.compre.max"
  | "ap.err.name"
  | "ap.err.terms"
  | "ap.err.adult";

export type ApplyErrors = Partial<Record<ApplyField, ApplyErrorKey>>;

export type ApplyContext = {
  // The first application creates the profile (PRD US-04), so it also asks for a name and the 18+ attestation.
  firstApplication: boolean;
};

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function codePoints(value: string): number {
  return [...value].length;
}

export function hasControlCharacters(value: string): boolean {
  return CONTROL_CHARACTERS.test(value);
}

// The links that will be sent: trimmed, blank rows dropped.
export function filledLinks(draft: ApplyDraft): string[] {
  return draft.workLinks.map((link) => link.trim()).filter((link) => link !== "");
}

// Which rows hold something that is not a usable link (used to mark the row, not to add a second message).
export function invalidLinkRows(draft: ApplyDraft): boolean[] {
  return draft.workLinks.map((link) => {
    const value = link.trim();
    return value !== "" && (value.length > APPLY_LIMITS.LINK_MAX || !isHttpsUrl(value));
  });
}

function optionalTooLong(value: string, max: number): boolean {
  const text = value.trim();
  return codePoints(text) > max || hasControlCharacters(text);
}

// UX only. The server revalidates with the same rules (AGENTS.md section 4.4, FES-001 ER-14).
export function validateApplication(draft: ApplyDraft, context: ApplyContext): ApplyErrors {
  const errors: ApplyErrors = {};

  if (context.firstApplication) {
    const name = draft.displayName.trim();
    if (
      codePoints(name) < APPLY_LIMITS.DISPLAY_NAME_MIN ||
      codePoints(name) > APPLY_LIMITS.DISPLAY_NAME_MAX ||
      hasControlCharacters(name) ||
      /[\r\n]/.test(name)
    ) {
      errors.displayName = "ap.err.name";
    }
  }

  const pitch = draft.pitch.trim();
  if (codePoints(pitch) < 1) errors.pitch = "ap.err.pitch";
  else if (codePoints(pitch) > APPLY_LIMITS.PITCH_MAX || hasControlCharacters(pitch)) errors.pitch = "ap.err.pitch.max";

  if (draft.platform === null) errors.platform = "ap.err.platform";
  if (draft.usesProduct === null) errors.usesProduct = "ap.err.use";
  if (optionalTooLong(draft.usesNote, APPLY_LIMITS.NOTE_MAX)) errors.usesNote = "ap.err.note.max";

  if (filledLinks(draft).length === 0 || invalidLinkRows(draft).some(Boolean)) errors.workLinks = "ap.err.link";

  if (optionalTooLong(draft.comprehensionNote, APPLY_LIMITS.COMPREHENSION_MAX)) {
    errors.comprehensionNote = "ap.err.compre.max";
  }

  if (!draft.termsAccepted) errors.terms = "ap.err.terms";
  if (context.firstApplication && !draft.adultAttested) errors.adult = "ap.err.adult";
  return errors;
}

export function firstInvalidApplyField(errors: ApplyErrors): ApplyField | null {
  return APPLY_FIELD_ORDER.find((field) => errors[field] !== undefined) ?? null;
}
