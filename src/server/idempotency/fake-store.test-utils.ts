import type { ClaimRequest, ClaimResult, ExistingKey, IdempotencyStore, KeyScope, StoredResponse } from "@/server/idempotency/store";

// An in-memory IdempotencyStore with the same rules as the SQL: a claim wins only if the key is
// free, expired, or held by a request older than `staleBefore`.

type Row = { requestHash: string; status: "in_progress" | "completed"; createdAt: Date; expiresAt: Date; response: StoredResponse | null };

export class FakeIdempotencyStore implements IdempotencyStore {
  readonly rows = new Map<string, Row>();
  failComplete: Error | null = null;
  purges: Date[] = [];

  private id(scope: KeyScope) {
    return `${scope.userId}|${scope.route}|${scope.key}`;
  }

  async claim(request: ClaimRequest): Promise<ClaimResult> {
    const id = this.id(request);
    const row = this.rows.get(id);
    const free =
      !row ||
      row.expiresAt.getTime() <= request.now.getTime() ||
      (row.status === "in_progress" && row.createdAt.getTime() <= request.staleBefore.getTime());
    if (free) {
      this.rows.set(id, { requestHash: request.requestHash, status: "in_progress", createdAt: request.now, expiresAt: request.expiresAt, response: null });
      return { claimed: true };
    }
    const existing: ExistingKey = { requestHash: row.requestHash, status: row.status, response: row.response };
    return { claimed: false, existing };
  }

  async complete(scope: KeyScope, requestHash: string, response: StoredResponse): Promise<void> {
    if (this.failComplete) throw this.failComplete;
    const row = this.rows.get(this.id(scope));
    if (row && row.requestHash === requestHash && row.status === "in_progress") {
      this.rows.set(this.id(scope), { ...row, status: "completed", response });
    }
  }

  async release(scope: KeyScope, requestHash: string): Promise<void> {
    const row = this.rows.get(this.id(scope));
    if (row && row.requestHash === requestHash && row.status === "in_progress") this.rows.delete(this.id(scope));
  }

  async purgeExpired(before: Date): Promise<void> {
    this.purges.push(before);
    for (const [id, row] of this.rows) if (row.expiresAt.getTime() < before.getTime()) this.rows.delete(id);
  }
}
