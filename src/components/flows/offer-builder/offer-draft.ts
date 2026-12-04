import {
  DELIVERABLE_TYPES,
  OBJECTIVES,
  USAGE_RIGHTS,
  type DeliverableType,
  type Objective,
  type UsageRights,
} from "@/components/offers/offer-types";

export { DELIVERABLE_TYPES, OBJECTIVES, USAGE_RIGHTS };
export type { DeliverableType, Objective, UsageRights };

export type DeliverableRow = {
  id: string;
  format: string;
  quantity: number;
  dueDate: string; // YYYY-MM-DD
};

export function blankRow(id: string): DeliverableRow {
  return { id, format: "", quantity: 1, dueDate: "" };
}

// Form values only. No credentials, files or payment details (FES-001 section 10.3).
export type OfferDraft = {
  productUrl: string;
  pitch: string;
  objective: Objective | null;
  deliverableType: DeliverableType | null;
  flatPayCents: number | null;
  slots: number;
  deliverables: DeliverableRow[];
  usageRights: UsageRights | null;
  audienceProblem: string;
  mustShow: string;
  mustAvoid: string;
};

export const EMPTY_DRAFT: OfferDraft = {
  productUrl: "",
  pitch: "",
  objective: null,
  deliverableType: null,
  flatPayCents: null,
  slots: 1,
  deliverables: [],
  usageRights: null,
  audienceProblem: "",
  mustShow: "",
  mustAvoid: "",
};

// What a new builder shows: the empty draft with one blank deliverable row to type into.
export const INITIAL_DRAFT: OfferDraft = { ...EMPTY_DRAFT, deliverables: [blankRow("first")] };

export function withAtLeastOneRow(draft: OfferDraft): OfferDraft {
  return draft.deliverables.length > 0 ? draft : { ...draft, deliverables: [blankRow("first")] };
}

export type OfferField =
  | "productUrl"
  | "pitch"
  | "objective"
  | "deliverableType"
  | "flatPay"
  | "slots"
  | "deliverables"
  | "usageRights"
  | "audienceProblem"
  | "mustShow"
  | "mustAvoid";

// Order of fields on screen; the first invalid one takes focus (FES-001 DR-42).
export const FIELD_ORDER: readonly OfferField[] = [
  "productUrl",
  "pitch",
  "objective",
  "deliverableType",
  "deliverables",
  "flatPay",
  "slots",
  "usageRights",
  "audienceProblem",
  "mustShow",
  "mustAvoid",
];

export type SectionId = "product" | "goal" | "content" | "pay" | "rights" | "audience" | "avoid" | "disclosure";

export type SectionSpec = {
  id: SectionId;
  fields: readonly OfferField[];
};

export const SECTIONS: readonly SectionSpec[] = [
  { id: "product", fields: ["productUrl", "pitch"] },
  { id: "goal", fields: ["objective"] },
  { id: "content", fields: ["deliverableType", "deliverables"] },
  { id: "pay", fields: ["flatPay", "slots"] },
  { id: "rights", fields: ["usageRights"] },
  { id: "audience", fields: ["audienceProblem"] },
  { id: "avoid", fields: ["mustShow", "mustAvoid"] },
  { id: "disclosure", fields: [] },
];

// The eight required fields of PRD US-01 ("N of 8 ready"). Pitch is not one of them.
export const RAIL_SEGMENTS: readonly (readonly OfferField[])[] = [
  ["productUrl"],
  ["objective"],
  ["deliverableType"],
  ["flatPay", "slots"],
  ["deliverables"],
  ["usageRights"],
  ["audienceProblem"],
  ["mustShow", "mustAvoid"],
];
