import { waitingFor } from "./deal-owner";
import type { DealRow, Role } from "./deal-types";

// Rows waiting on this person come first, then the most recently updated. The id breaks ties so the order never flickers.
export function sortRows(role: Role, rows: readonly DealRow[]): DealRow[] {
  return [...rows].sort((a, b) => {
    const aYou = waitingFor(role, a).kind === "you" ? 0 : 1;
    const bYou = waitingFor(role, b).kind === "you" ? 0 : 1;
    return aYou - bYou || b.updatedOn.localeCompare(a.updatedOn) || a.id.localeCompare(b.id);
  });
}
