import type { DealRow, Role } from "./deal-types";

export type Owner = Role | "nobody";

// Who has to act next, read from the PRD section 10.5 transitions:
//   an application waits for the founder; a new deal waits for the creator to confirm (C-53) and deliver;
//   a review and a statement wait for the founder; "marked paid" waits for the creator to acknowledge.
// Measuring is the system's, a dispute is the operator's, and every other state is finished.
export function actingParty(row: DealRow): Owner {
  if (row.kind === "application") return row.status === "submitted" ? "founder" : "nobody";
  switch (row.status) {
    case "invited":
    case "awaiting_confirmation":
    case "active":
    case "paid_marked":
      return "creator";
    case "awaiting_founder_review":
    case "statement_issued":
      return "founder";
    default:
      return "nobody";
  }
}

export type Waiting = { kind: "you" } | { kind: "them" } | { kind: "none" };

export function waitingFor(role: Role, row: DealRow): Waiting {
  const owner = actingParty(row);
  if (owner === "nobody") return { kind: "none" };
  return owner === role ? { kind: "you" } : { kind: "them" };
}
