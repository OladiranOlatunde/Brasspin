import { and, eq, lt, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { idempotencyKeys } from "@/db/schema";
import type { ClaimRequest, ClaimResult, IdempotencyStore, KeyScope } from "@/server/idempotency/store";

// Postgres implementation. The claim is one statement, so two simultaneous requests with one key
// cannot both win: the primary key serialises them, and the loser reads who holds it.

const CLAIM_ATTEMPTS = 3;

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

export function createIdempotencyStore(db: Database): IdempotencyStore {
  const scopeOf = (scope: KeyScope) =>
    and(eq(idempotencyKeys.userId, scope.userId), eq(idempotencyKeys.route, scope.route), eq(idempotencyKeys.key, scope.key));

  return {
    async claim(request: ClaimRequest): Promise<ClaimResult> {
      // The row can be released between the failed insert and the read; claim again then.
      for (let attempt = 0; attempt < CLAIM_ATTEMPTS; attempt += 1) {
        const won = await db.execute(sql`
          insert into idempotency_keys (user_id, route, key, request_hash, status, created_at, expires_at)
          values (${request.userId}::uuid, ${request.route}, ${request.key}, ${request.requestHash}, 'in_progress',
                  ${request.now.toISOString()}::timestamptz, ${request.expiresAt.toISOString()}::timestamptz)
          on conflict (user_id, route, key) do update
            set request_hash = excluded.request_hash,
                status = 'in_progress',
                response_status = null,
                response_body = null,
                response_content_type = null,
                created_at = excluded.created_at,
                expires_at = excluded.expires_at
            where idempotency_keys.expires_at <= ${request.now.toISOString()}::timestamptz
               or (idempotency_keys.status = 'in_progress'
                   and idempotency_keys.created_at <= ${request.staleBefore.toISOString()}::timestamptz)
          returning 1 as claimed
        `);
        if (rowsOf(won).length > 0) return { claimed: true };

        const rows = await db.select().from(idempotencyKeys).where(scopeOf(request)).limit(1);
        const row = rows[0];
        if (!row) continue;
        return {
          claimed: false,
          existing: {
            requestHash: row.requestHash,
            status: row.status === "completed" ? "completed" : "in_progress",
            response:
              row.status === "completed" && row.responseStatus !== null && row.responseBody !== null
                ? { status: row.responseStatus, body: row.responseBody, contentType: row.responseContentType ?? "application/json" }
                : null,
          },
        };
      }
      throw new Error("could not claim or read the idempotency key");
    },

    async complete(scope, requestHash, response) {
      await db
        .update(idempotencyKeys)
        .set({
          status: "completed",
          responseStatus: response.status,
          responseBody: response.body,
          responseContentType: response.contentType,
        })
        .where(and(scopeOf(scope), eq(idempotencyKeys.requestHash, requestHash), eq(idempotencyKeys.status, "in_progress")));
    },

    async release(scope, requestHash) {
      await db
        .delete(idempotencyKeys)
        .where(and(scopeOf(scope), eq(idempotencyKeys.requestHash, requestHash), eq(idempotencyKeys.status, "in_progress")));
    },

    async purgeExpired(before) {
      await db.delete(idempotencyKeys).where(lt(idempotencyKeys.expiresAt, before));
    },
  };
}
