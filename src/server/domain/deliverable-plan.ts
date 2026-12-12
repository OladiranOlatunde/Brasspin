import { DELIVERABLE_SPACING_DAYS } from "@/config/constants";

// The deliverables a deal starts with: one per `deliverablesTotal` in the frozen terms, the nth due
// n spacings after the creator confirms. The deal service creates them from this plan, and the invite
// preview shows the same plan, so what a creator reads before accepting is what the deal will hold.
export type PlannedDeliverable = { seq: number; title: string; dueInDays: number };

export function plannedDeliverables(deliverablesTotal: number): PlannedDeliverable[] {
  return Array.from({ length: deliverablesTotal }, (_, index) => {
    const seq = index + 1;
    return { seq, title: `Deliverable ${seq}`, dueInDays: seq * DELIVERABLE_SPACING_DAYS };
  });
}
