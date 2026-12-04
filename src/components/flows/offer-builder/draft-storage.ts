import {
  DELIVERABLE_TYPES,
  EMPTY_DRAFT,
  OBJECTIVES,
  USAGE_RIGHTS,
  type DeliverableRow,
  type OfferDraft,
} from "./offer-draft";
import { OFFER_LIMITS } from "./offer-limits";

const STORAGE_VERSION = 1;
const KEY_PREFIX = "bp_offer_draft";

export function draftKey(userId: string, draftId: string): string {
  return `${KEY_PREFIX}:${userId}:${draftId}`;
}

export function serializeDraft(draft: OfferDraft): string {
  return JSON.stringify({ v: STORAGE_VERSION, draft });
}

function text(value: unknown, fallback: string, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : fallback;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function row(value: unknown): DeliverableRow | null {
  if (typeof value !== "object" || value === null) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== "string" || typeof candidate.quantity !== "number") return null;
  return {
    id: candidate.id.slice(0, 40),
    format: text(candidate.format, "", 200),
    quantity: Number.isInteger(candidate.quantity) ? candidate.quantity : 1,
    dueDate: text(candidate.dueDate, "", 10),
  };
}

// Storage is untrusted: a corrupt or hand-edited value must never crash the form or smuggle in a bad type.
export function parseDraft(raw: string | null): OfferDraft | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const envelope = parsed as Record<string, unknown>;
  if (envelope.v !== STORAGE_VERSION) return null;
  if (typeof envelope.draft !== "object" || envelope.draft === null) return null;
  const d = envelope.draft as Record<string, unknown>;

  const pay = d.flatPayCents;
  const slots = d.slots;
  const rows = Array.isArray(d.deliverables)
    ? d.deliverables
        .slice(0, OFFER_LIMITS.MAX_DELIVERABLES_PER_DEAL)
        .map(row)
        .filter((item): item is DeliverableRow => item !== null)
    : [];

  return {
    productUrl: text(d.productUrl, "", 2000),
    pitch: text(d.pitch, "", 1000),
    objective: oneOf(d.objective, OBJECTIVES),
    deliverableType: oneOf(d.deliverableType, DELIVERABLE_TYPES),
    flatPayCents: typeof pay === "number" && Number.isInteger(pay) && pay >= 0 ? pay : null,
    slots: typeof slots === "number" && Number.isInteger(slots) ? slots : EMPTY_DRAFT.slots,
    deliverables: rows,
    usageRights: oneOf(d.usageRights, USAGE_RIGHTS),
    audienceProblem: text(d.audienceProblem, "", 5000),
    mustShow: text(d.mustShow, "", 2000),
    mustAvoid: text(d.mustAvoid, "", 2000),
  };
}
