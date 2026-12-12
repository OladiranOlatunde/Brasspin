// What the "deal lapse" tick step reads and writes (PRD 10.5.3: active -> lapsed).

export type LapseCandidate = {
  dealId: string;
  status: string;
  deliverables: { status: string }[];
};

export type FindLapseCandidates = {
  // The deal status to look at (from the deal machine) and the deliverable statuses that count as
  // lapsed or cancelled.
  status: string;
  lapsedOrCancelled: readonly string[];
  limit: number;
};

export type LapseDeal = {
  dealId: string;
  from: string;
  to: string;
  event: string;
  lapsedOrCancelled: readonly string[];
  requestId: string;
};

export interface LapseRepository {
  // Deals in `status` with at least one deliverable and none outside `lapsedOrCancelled`, oldest
  // first, each with its deliverables. Rows are only read here.
  findCandidates(query: FindLapseCandidates): Promise<LapseCandidate[]>;
  // One statement: the deal moves from -> to, with its audit row, only while it is still in `from`
  // and every deliverable (at least one) is still lapsed or cancelled. False when nothing moved.
  lapse(change: LapseDeal): Promise<boolean>;
}
