import { and, eq, gte, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { conversionEvents } from "@/db/schema";

// Read-only. The customers metric is the number of DISTINCT user_ref across counted events of one type
// (excluded_reason is null) for a startup inside [from, to). Events without a user_ref cannot be told apart, so
// they are not customers. Slice 3 (statement and settlement input) reads this; it does not write anything.
export type CountCustomersInput = {
  startupId: string;
  siteId?: string;
  linkId?: string;
  eventType: string;
  from: Date;
  to: Date;
};

export async function countCustomers(db: Database, input: CountCustomersInput): Promise<number> {
  const rows = await db
    .select({ customers: sql<string>`count(distinct ${conversionEvents.userRef})` })
    .from(conversionEvents)
    .where(
      and(
        eq(conversionEvents.startupId, input.startupId),
        eq(conversionEvents.eventType, input.eventType),
        isNull(conversionEvents.excludedReason),
        isNotNull(conversionEvents.userRef),
        gte(conversionEvents.occurredAt, input.from),
        lt(conversionEvents.occurredAt, input.to),
        input.siteId === undefined ? undefined : eq(conversionEvents.siteId, input.siteId),
        input.linkId === undefined ? undefined : eq(conversionEvents.linkId, input.linkId),
      ),
    );
  return Number(rows[0]?.customers ?? 0);
}
