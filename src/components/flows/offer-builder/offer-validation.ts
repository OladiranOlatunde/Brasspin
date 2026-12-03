import {
  FIELD_ORDER,
  RAIL_SEGMENTS,
  SECTIONS,
  type DeliverableRow,
  type OfferDraft,
  type OfferField,
  type SectionId,
} from "./offer-draft";
import { OFFER_LIMITS, TEXT_LIMITS } from "./offer-limits";

// Keys of the FES-001 copy table (section 15.7 and the field tables in section 15.3).
export type ErrorKey =
  | "ob.err.required"
  | "ob.err.url"
  | "ob.err.pitch"
  | "ob.err.objective"
  | "ob.err.rights"
  | "ob.err.audience"
  | "ob.err.show"
  | "ob.err.avoid"
  | "ob.err.deliverables"
  | "ob.err.pay.min"
  | "ob.err.pay.cap"
  | "ob.err.dates.past"
  | "ob.err.slots";

export type OfferErrors = Partial<Record<OfferField, ErrorKey>>;

export type RowErrors = Partial<Record<"format" | "quantity" | "dueDate", ErrorKey>>;

const MS_PER_DAY = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function dayNumber(iso: string): number | null {
  const m = ISO_DAY.exec(iso);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return ms / MS_PER_DAY;
}

export function isHttpsUrl(text: string): boolean {
  const value = text.trim();
  if (value === "" || /\s/.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === "https:" && url.username === "" && url.password === "" && url.hostname.includes(".");
}

export function validateRow(row: DeliverableRow, todayIso: string): RowErrors {
  const errors: RowErrors = {};
  if (row.format.trim() === "" || row.format.length > TEXT_LIMITS.FORMAT_MAX) {
    errors.format = "ob.err.required";
  }
  if (!Number.isInteger(row.quantity) || row.quantity < 1) {
    errors.quantity = "ob.err.required";
  }
  const due = dayNumber(row.dueDate);
  const today = dayNumber(todayIso);
  if (due === null || today === null) {
    errors.dueDate = "ob.err.deliverables";
  } else if (due - today < OFFER_LIMITS.MIN_DEADLINE_LEAD_DAYS) {
    errors.dueDate = "ob.err.dates.past";
  }
  return errors;
}

export function validateOffer(draft: OfferDraft, todayIso: string): OfferErrors {
  const errors: OfferErrors = {};

  if (!isHttpsUrl(draft.productUrl)) errors.productUrl = "ob.err.url";

  const pitch = draft.pitch.trim();
  if (pitch !== "" && (pitch.length < TEXT_LIMITS.PITCH_MIN || pitch.length > TEXT_LIMITS.PITCH_MAX)) {
    errors.pitch = "ob.err.pitch";
  }

  if (draft.objective === null) errors.objective = "ob.err.objective";
  if (draft.deliverableType === null) errors.deliverableType = "ob.err.required";

  if (draft.flatPayCents === null) {
    errors.flatPay = "ob.err.required";
  } else if (draft.flatPayCents < OFFER_LIMITS.MIN_BASE_CENTS) {
    errors.flatPay = "ob.err.pay.min";
  } else if (draft.flatPayCents > OFFER_LIMITS.MAX_TOTAL_CAP_CENTS) {
    errors.flatPay = "ob.err.pay.cap";
  }

  if (
    !Number.isInteger(draft.slots) ||
    draft.slots < 1 ||
    draft.slots > OFFER_LIMITS.MAX_SLOTS_PER_OFFER
  ) {
    errors.slots = "ob.err.slots";
  }

  if (draft.deliverables.length === 0 || draft.deliverables.length > OFFER_LIMITS.MAX_DELIVERABLES_PER_DEAL) {
    errors.deliverables = "ob.err.deliverables";
  } else {
    for (const row of draft.deliverables) {
      const rowErrors = validateRow(row, todayIso);
      const first = rowErrors.dueDate ?? rowErrors.format ?? rowErrors.quantity;
      if (first) {
        errors.deliverables = first === "ob.err.required" ? "ob.err.deliverables" : first;
        break;
      }
    }
  }

  if (draft.usageRights === null) errors.usageRights = "ob.err.rights";

  const audience = draft.audienceProblem.trim();
  if (audience.length < TEXT_LIMITS.AUDIENCE_MIN || audience.length > TEXT_LIMITS.AUDIENCE_MAX) {
    errors.audienceProblem = "ob.err.audience";
  }

  if (draft.mustShow.trim() === "") errors.mustShow = "ob.err.show";
  if (draft.mustAvoid.trim() === "") errors.mustAvoid = "ob.err.avoid";

  return errors;
}

export function firstInvalidField(errors: OfferErrors): OfferField | null {
  return FIELD_ORDER.find((field) => errors[field] !== undefined) ?? null;
}

export function sectionOfField(field: OfferField): SectionId {
  const section = SECTIONS.find((candidate) => candidate.fields.includes(field));
  if (!section) throw new Error(`Field ${field} is in no section`);
  return section.id;
}

// "N of 8 ready": a segment fills when none of its fields has an error.
export function readySegments(errors: OfferErrors): boolean[] {
  return RAIL_SEGMENTS.map((fields) => fields.every((field) => errors[field] === undefined));
}

export function readyCount(errors: OfferErrors): number {
  return readySegments(errors).filter(Boolean).length;
}

export function hasValue(draft: OfferDraft, field: OfferField): boolean {
  switch (field) {
    case "productUrl":
      return draft.productUrl.trim() !== "";
    case "pitch":
      return draft.pitch.trim() !== "";
    case "objective":
      return draft.objective !== null;
    case "deliverableType":
      return draft.deliverableType !== null;
    case "flatPay":
      return draft.flatPayCents !== null;
    case "slots":
      return false;
    case "deliverables":
      return draft.deliverables.some((row) => row.format.trim() !== "" || row.dueDate !== "");
    case "usageRights":
      return draft.usageRights !== null;
    case "audienceProblem":
      return draft.audienceProblem.trim() !== "";
    case "mustShow":
      return draft.mustShow.trim() !== "";
    case "mustAvoid":
      return draft.mustAvoid.trim() !== "";
  }
}

export type SectionStatus = "empty" | "in-progress" | "done";

// Derived from field validity, never stored (FES-001 section 5.2.3 rule 1).
export function sectionStatus(draft: OfferDraft, errors: OfferErrors, id: SectionId): SectionStatus {
  const section = SECTIONS.find((candidate) => candidate.id === id);
  if (!section || section.fields.length === 0) return "done";
  const anyValue = section.fields.some((field) => hasValue(draft, field));
  const allValid = section.fields.every((field) => errors[field] === undefined);
  if (allValid && anyValue) return "done";
  return anyValue ? "in-progress" : "empty";
}
