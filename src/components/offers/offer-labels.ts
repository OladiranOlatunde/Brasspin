import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { OFFERS_COPY } from "@/components/copy/offers";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatDay } from "./format-day";
import type { DeliverableType, Objective, OfferDeliverable, UsageRights } from "./offer-types";

export function objectiveLabel(objective: Objective): string {
  return copy[`ob.goal.${objective}.title`];
}

export function deliverableTypeLabel(type: DeliverableType): string {
  return copy[`ob.type.${type}.title`];
}

export function usageRightsLabel(rights: UsageRights): string {
  return copy[`ob.rights.${rights}.title`];
}

export function deliverableLine(row: OfferDeliverable): string {
  if (!row.dueDate) return fillCopy(OFFERS_COPY["of.deliverable.line.noDate"], { quantity: row.quantity, format: row.format });
  return fillCopy(OFFERS_COPY["of.deliverable.line"], {
    quantity: row.quantity,
    format: row.format,
    date: formatDay(row.dueDate),
  });
}

export function slotsLabel(slotsLeft: number, slotsTotal: number): string {
  return fillCopy(OFFERS_COPY["of.slots"], { n: slotsLeft, total: slotsTotal });
}
