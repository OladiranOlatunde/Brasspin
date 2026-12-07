// Storage for Idempotency-Key (OQ-56, ADR-016 section 2.3). Implemented by Postgres; tests use a
// fake. Narrow on purpose, so the rules live in one place (runner.ts) and the SQL in another.

export type StoredResponse = { status: number; body: string; contentType: string };

export type KeyScope = { userId: string; route: string; key: string };

export type ExistingKey = {
  requestHash: string;
  status: "in_progress" | "completed";
  response: StoredResponse | null;
};

export type ClaimRequest = KeyScope & {
  requestHash: string;
  now: Date;
  expiresAt: Date;
  // A request still in progress that started at or before this is dead and may be taken over.
  staleBefore: Date;
};

export type ClaimResult = { claimed: true } | { claimed: false; existing: ExistingKey };

export interface IdempotencyStore {
  // Takes the key if it is free, expired, or held by a dead request. Otherwise says who holds it.
  claim(request: ClaimRequest): Promise<ClaimResult>;
  // Stores the response against a claim this caller holds (same request hash, still in progress).
  complete(scope: KeyScope, requestHash: string, response: StoredResponse): Promise<void>;
  // Frees a claim this caller holds, so the client can retry. Never touches a completed key.
  release(scope: KeyScope, requestHash: string): Promise<void>;
  // Deletes keys that expired before `before`.
  purgeExpired(before: Date): Promise<void>;
}
