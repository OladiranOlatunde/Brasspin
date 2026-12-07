import { lt, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { rateLimitCounters } from "@/db/schema/platform";
import type { RateLimitStore } from "@/server/rate-limit/store";

// Postgres implementation of the counter (ADR-016). One statement per increment:
// insert ... on conflict do update set count = count + 1 returning count. Postgres locks the
// conflicting row for the update, so the increment is atomic without a transaction.
// Only insert and delete are used, so the Edge middleware can pass a client built without the schema.
export function createRateLimitStore(db: Pick<Database, "insert" | "delete">): RateLimitStore {
  return {
    async increment(key, windowStart) {
      const rows = await db
        .insert(rateLimitCounters)
        .values({ key, windowStart, count: 1 })
        .onConflictDoUpdate({
          target: [rateLimitCounters.key, rateLimitCounters.windowStart],
          set: { count: sql`${rateLimitCounters.count} + 1` },
        })
        .returning({ count: rateLimitCounters.count });

      const row = rows[0];
      if (!row) throw new Error("rate-limit increment returned no row");
      return { count: row.count, created: row.count === 1 };
    },

    async purgeBefore(before) {
      await db.delete(rateLimitCounters).where(lt(rateLimitCounters.windowStart, before));
    },
  };
}
