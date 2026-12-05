// PRD section 10.5.2 and 10.5.3. These are the only values; none is added here.
export const APPLICATION_STATUSES = ["submitted", "accepted", "declined", "withdrawn", "auto_closed"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const DEAL_STATES = [
  "invited",
  "awaiting_confirmation",
  "active",
  "measuring",
  "awaiting_founder_review",
  "statement_issued",
  "paid_marked",
  "completed",
  "disputed",
  "cancelled",
  "lapsed",
  "completed_unacknowledged",
  "expired_unconfirmed",
] as const;
export type DealState = (typeof DEAL_STATES)[number];

type RowBase = {
  id: string;
  offerTitle: string;
  counterpart: string; // the creator's name to a founder, the startup's name to a creator
  payCents: number;
  updatedOn: string; // YYYY-MM-DD
  dueOn?: string; // YYYY-MM-DD, when a step has a deadline
  href: string;
};

export type DealRow =
  | (RowBase & { kind: "application"; status: ApplicationStatus })
  | (RowBase & { kind: "deal"; status: DealState });

export type Role = "founder" | "creator";
