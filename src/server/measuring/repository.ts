// What the "start measuring" tick step reads and writes (PRD 10.5.3: active -> measuring).

export type MeasuringCandidate = {
  dealId: string;
  status: string;
  measurementDays: number;
  deliverables: { status: string; firstPostedAt: Date | null }[];
};

export type FindCandidates = {
  // The deal status to look at (from the deal machine) and the deliverable statuses that count as terminal.
  status: string;
  terminalStatuses: readonly string[];
  limit: number;
};

export type StartMeasuring = {
  dealId: string;
  from: string;
  to: string;
  terminalStatuses: readonly string[];
  settleAfter: Date;
  requestId: string;
};

export interface MeasuringRepository {
  // Deals in `status` with at least one deliverable and no deliverable outside `terminalStatuses`,
  // oldest first, each with its deliverables. Rows are only read here.
  findCandidates(query: FindCandidates): Promise<MeasuringCandidate[]>;
  // One statement: the deal moves from -> to and gets settle_after, with its audit row, only while it
  // is still in `from` and every deliverable is still terminal. Returns false when nothing moved.
  start(change: StartMeasuring): Promise<boolean>;
}
