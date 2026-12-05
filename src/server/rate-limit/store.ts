// Storage for the rate-limit counter (ADR-016). Implemented by Postgres; tests use a fake.
// Kept narrow so the limiter stays pure and the SQL lives in one place.

export type IncrementResult = {
  // The count after this increment.
  count: number;
  // True when this call inserted the row, that is, it is the first hit in this window. Used to
  // run housekeeping once per key per window instead of on every request.
  created: boolean;
};

export type RateLimitStore = {
  increment(key: string, windowStart: Date): Promise<IncrementResult>;
  // Deletes counter rows whose window started before `before`.
  purgeBefore(before: Date): Promise<void>;
};
