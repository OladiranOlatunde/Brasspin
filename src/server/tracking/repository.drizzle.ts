import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { deals, deliverables, offers, trackingLinks } from "@/db/schema";
import type { NewClick, TrackedLink, TrackingRepository } from "@/server/tracking/repository";

// The only module that writes SQL for the click path. Two statements in the whole request: one
// read before the redirect, one insert after it.

export function createDrizzleTrackingRepository(db: Database): TrackingRepository {
  return {
    // One join, one round trip. tracking_links.code is unique, so this is an index lookup.
    async findLinkByCode(code: string): Promise<TrackedLink | null> {
      const rows = await db
        .select({
          linkId: trackingLinks.id,
          destinationUrl: trackingLinks.destinationUrl,
          revokedAt: trackingLinks.revokedAt,
          dealStatus: deals.status,
          linkMode: deals.linkMode,
          offerSlug: offers.slug,
        })
        .from(trackingLinks)
        .innerJoin(deliverables, eq(trackingLinks.deliverableId, deliverables.id))
        .innerJoin(deals, eq(deliverables.dealId, deals.id))
        .innerJoin(offers, eq(deals.offerId, offers.id))
        .where(eq(trackingLinks.code, code))
        .limit(1);
      return rows[0] ?? null;
    },

    // One statement. is_unique is "no click for this link and ip_hash in the last N minutes"
    // (PRD 10.8.1 step 4), decided inside the insert so no read is needed. Two truly simultaneous
    // first clicks from one visitor can both count as unique; that is a small over-count, not a
    // missed click. click_events is append-only: nothing here updates or deletes.
    async recordClick(click: NewClick): Promise<void> {
      const at = click.occurredAt.toISOString();
      await db.execute(sql`
        insert into click_events (link_id, occurred_at, ip_hash, ua_class, is_unique, kind, click_token)
        values (
          ${click.linkId}::uuid,
          ${at}::timestamptz,
          ${click.ipHash},
          ${click.uaClass},
          not exists (
            select 1 from click_events earlier
            where earlier.link_id = ${click.linkId}::uuid
              and earlier.ip_hash = ${click.ipHash}
              and earlier.occurred_at > ${at}::timestamptz - make_interval(mins => ${click.dedupeMinutes}::int)
          ),
          ${click.kind},
          ${click.clickToken}
        )
      `);
    },
  };
}
