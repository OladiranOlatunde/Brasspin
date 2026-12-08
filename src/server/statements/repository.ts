import type { Metrics, Settlement } from "@/server/domain/settlement/types";
import type { BlockReason, StatementRunDeal } from "@/server/domain/settlement/statement-run";

// What the statement run (PRD 10.7.2, tick T8 and T9) reads and writes. Each write is one SQL
// statement that moves the deal only while it is still in the status the run read, so a second tick,
// or two at once, finds nothing left to do and never issues a second statement.

export type DueDeal = StatementRunDeal & {
  id: string;
  // The terms' conversion event ("signup", "trial", "purchase"), or null when the terms pay none.
  conversionEvent: string | null;
};

export type FindDue = {
  status: string;
  // measuring: settle_after at or before this (now minus the late-event grace).
  // awaiting_founder_review: review_deadline at or before this (now).
  dueBy: Date;
  limit: number;
};

export type LoadMetrics = {
  dealId: string;
  conversionEvent: string | null;
  // C-52: snapshots and events that arrive up to this long after a window ends still count.
  graceMs: number;
};

type Move = { dealId: string; from: string; to: string; now: Date; requestId: string };

export type LapseChange = Move;
export type RouteChange = Move & { reviewDeadline: Date; wouldAddCents: number };
export type IssueChange = Move & {
  settlementId: string;
  // The deal's terms hash and canon version, copied onto the settlement. The write also requires the
  // deal to still carry this hash.
  termsHash: string;
  canonVersion: number;
  settlement: Settlement;
  inputs: Record<string, unknown>;
  acceptCreatorReported: boolean;
  // Silence at the review deadline stores the decision it implies (accept = false).
  recordFounderDecision: boolean;
  step: "settle" | "review_deadline";
};
export type BlockChange = { dealId: string; reason: BlockReason; detail: string; requestId: string };

export interface StatementRunRepository {
  findDue(query: FindDue): Promise<DueDeal[]>;
  loadMetrics(query: LoadMetrics): Promise<Metrics>;
  // measuring -> lapsed, with an audit row. No settlement. False when the deal had already moved.
  lapse(change: LapseChange): Promise<boolean>;
  // measuring -> awaiting_founder_review, review_deadline set, audit row, E-14 to the founder.
  routeToReview(change: RouteChange): Promise<boolean>;
  // -> statement_issued with settlements version 1, two audit rows, E-15 to the founder and the creator.
  issue(change: IssueChange): Promise<boolean>;
  // INV-13 and unsettleable inputs: an open integrity flag for the operator, once per deal and reason.
  flagBlocked(change: BlockChange): Promise<boolean>;
}
