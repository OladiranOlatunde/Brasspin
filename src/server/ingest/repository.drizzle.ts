import { and, eq, gt, gte, isNull, lt, or, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { clickEvents, conversionEvents, deals, deliverables, ingestRateWindows, pixelSites, trackingLinks } from "@/db/schema";
import type { DroppedWindow, IngestRepository, NewConversion, RefLookup, SiteRecord } from "@/server/ingest/repository";

// The only module that writes SQL for event ingest.
const NON_CONVERSION_TYPES = new Set(["verify", "ping"]);
// Writing last_event_at on every event would make every event an UPDATE of one hot row.
const LAST_EVENT_REFRESH_MS = 60_000;

export function createDrizzleIngestRepository(db: Database): IngestRepository {
  return {
    async findSite(siteId): Promise<SiteRecord | null> {
      const rows = await db
        .select({
          siteId: pixelSites.siteId,
          startupId: pixelSites.startupId,
          domains: pixelSites.domains,
          secretEnc: pixelSites.secretEnc,
          secretPrevEnc: pixelSites.secretPrevEnc,
          secretRotatedAt: pixelSites.secretRotatedAt,
        })
        .from(pixelSites)
        .where(eq(pixelSites.siteId, siteId))
        .limit(1);
      return rows[0] ?? null;
    },

    // One statement: insert the window, or add one while it is under the limit. The row lock Postgres takes on the
    // conflicting row makes the check and the increment atomic. No row back means the window is full.
    async consumeRateWindow(startupId, windowStart, limit) {
      const admitted = await db
        .insert(ingestRateWindows)
        .values({ startupId, windowStart, acceptedCount: 1 })
        .onConflictDoUpdate({
          target: [ingestRateWindows.startupId, ingestRateWindows.windowStart],
          set: { acceptedCount: sql`${ingestRateWindows.acceptedCount} + 1` },
          setWhere: sql`${ingestRateWindows.acceptedCount} < ${limit}`,
        })
        .returning({ accepted: ingestRateWindows.acceptedCount });
      if (admitted.length > 0) return { allowed: true };
      await db
        .update(ingestRateWindows)
        .set({ droppedCount: sql`${ingestRateWindows.droppedCount} + 1` })
        .where(and(eq(ingestRateWindows.startupId, startupId), eq(ingestRateWindows.windowStart, windowStart)));
      return { allowed: false };
    },

    // The token must belong to a click on a link of THIS startup's deals; another startup's token is "unknown".
    async lookupRef(startupId, clickToken): Promise<RefLookup | null> {
      const rows = await db
        .select({
          linkId: trackingLinks.id,
          clickToken: clickEvents.clickToken,
          firstClickAt: sql<string | null>`(select min(c2.occurred_at) from click_events c2 where c2.link_id = ${trackingLinks.id})`,
        })
        .from(clickEvents)
        .innerJoin(trackingLinks, eq(clickEvents.linkId, trackingLinks.id))
        .innerJoin(deliverables, eq(trackingLinks.deliverableId, deliverables.id))
        .innerJoin(deals, eq(deliverables.dealId, deals.id))
        .where(and(eq(clickEvents.clickToken, clickToken), eq(deals.startupId, startupId)))
        .limit(1);
      const row = rows[0];
      if (!row || row.clickToken === null) return null;
      return { linkId: row.linkId, clickToken: row.clickToken, firstClickAt: row.firstClickAt === null ? null : new Date(row.firstClickAt) };
    },

    async insertConversion(event: NewConversion) {
      return db.transaction(async (tx) => {
        // IR-06: the same (site, user_ref, type) counts once. No unique index covers it, so serialise on a lock
        // keyed by the triple and look first. Verify and ping events carry no user_ref meaning.
        if (event.userRef !== null && !NON_CONVERSION_TYPES.has(event.eventType)) {
          const key = `${event.siteId}\u0001${event.userRef}\u0001${event.eventType}`;
          await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
          const seen = await tx
            .select({ id: conversionEvents.id })
            .from(conversionEvents)
            .where(
              and(
                eq(conversionEvents.siteId, event.siteId),
                eq(conversionEvents.userRef, event.userRef),
                eq(conversionEvents.eventType, event.eventType),
              ),
            )
            .limit(1);
          if (seen.length > 0) return "duplicate" as const;
        }
        // Any unique violation (site + event id, or link + click token + type) is a duplicate.
        const rows = await tx
          .insert(conversionEvents)
          .values({
            siteId: event.siteId,
            startupId: event.startupId,
            linkId: event.linkId,
            clickToken: event.clickToken,
            eventId: event.eventId,
            eventType: event.eventType,
            occurredAt: event.occurredAt,
            receivedAt: event.receivedAt,
            source: event.source,
            evidenceClass: event.evidenceClass,
            userRef: event.userRef,
            emailSha256: event.emailSha256,
            valueCents: event.valueCents,
            excludedReason: event.excludedReason,
          })
          .onConflictDoNothing()
          .returning({ id: conversionEvents.id });
        return rows.length > 0 ? ("inserted" as const) : ("duplicate" as const);
      });
    },

    async markSiteSeen(siteId, now, verified) {
      const stale = new Date(now.getTime() - LAST_EVENT_REFRESH_MS);
      await db
        .update(pixelSites)
        .set({
          lastEventAt: now,
          ...(verified ? { verifiedAt: sql`coalesce(${pixelSites.verifiedAt}, ${now.toISOString()}::timestamptz)` } : {}),
        })
        .where(
          and(
            eq(pixelSites.siteId, siteId),
            verified ? undefined : or(isNull(pixelSites.lastEventAt), lt(pixelSites.lastEventAt, stale)),
          ),
        );
    },

    async droppedSince(startupId, since): Promise<DroppedWindow[]> {
      const rows = await db
        .select({ windowStart: ingestRateWindows.windowStart, dropped: ingestRateWindows.droppedCount })
        .from(ingestRateWindows)
        .where(
          and(eq(ingestRateWindows.startupId, startupId), gte(ingestRateWindows.windowStart, since), gt(ingestRateWindows.droppedCount, 0)),
        )
        .orderBy(ingestRateWindows.windowStart);
      return rows;
    },
  };
}
