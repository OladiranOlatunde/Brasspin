import { formatCents } from "@/components/money/currency";
import { deliverableLine, deliverableTypeLabel, objectiveLabel, usageRightsLabel } from "@/components/offers/offer-labels";
import type { OfferDraft, SectionId } from "./offer-draft";
import { summarisePay } from "./pay-summary";

function hostOf(url: string): string {
  try {
    return new URL(url.trim()).hostname;
  } catch {
    return url.trim();
  }
}

function join(parts: Array<string | null | undefined>): string {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(" · ");
}

// The one-line summary a section shows when it is closed (FES-001 section 15.2). Empty when nothing is set.
export function sectionSummary(draft: OfferDraft, id: SectionId): string {
  switch (id) {
    case "product":
      return join([draft.productUrl.trim() ? hostOf(draft.productUrl) : null, draft.pitch]);
    case "goal":
      return draft.objective ? objectiveLabel(draft.objective) : "";
    case "content": {
      const row = draft.deliverables.find((item) => item.format.trim() !== "" && item.dueDate !== "");
      return join([draft.deliverableType ? deliverableTypeLabel(draft.deliverableType) : null, row ? deliverableLine(row) : null]);
    }
    case "pay": {
      if (draft.flatPayCents === null) return "";
      const pay = summarisePay(draft.flatPayCents, draft.slots);
      return join([formatCents(draft.flatPayCents), pay?.total]);
    }
    case "rights":
      return draft.usageRights ? usageRightsLabel(draft.usageRights) : "";
    case "audience":
      return draft.audienceProblem.trim();
    case "avoid":
      return join([draft.mustShow, draft.mustAvoid]);
    case "disclosure":
      return "";
  }
}
