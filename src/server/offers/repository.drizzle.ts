import { and, desc, eq, lt, or, sql, type SQL } from "drizzle-orm";
import type { Database } from "@/db/client";
import { auditLog, offers, pixelSites, startups } from "@/db/schema";
import type { Cursor } from "@/server/offers/cursor";
import {
  UniqueViolation,
  type AuditEntry,
  type ListFilters,
  type NewOfferRow,
  type OfferRepository,
  type OfferRow,
  type OfferWithStartup,
  type PublishChange,
} from "@/server/offers/repository";

// The only module that writes SQL for offers. Everything above it talks to the
// OfferRepository interface. The driver is node-postgres (ADR-041); `db.transaction` runs its
// statements in one transaction, which is how a change and its audit row stay together (PRD 10.5).

const UNIQUE_VIOLATION = "23505";
const CLAIM_ATTEMPTS = 3;

export function uniqueViolationOf(error: unknown): UniqueViolation | null {
  const candidates = [error, (error as { cause?: unknown } | null)?.cause];
  for (const candidate of candidates) {
    const { code, constraint } = (candidate ?? {}) as { code?: string; constraint?: string };
    if (code === UNIQUE_VIOLATION) return new UniqueViolation(constraint ?? "unknown");
  }
  return null;
}

export function auditRow(audit: AuditEntry) {
  return {
    actorUserId: audit.actorUserId,
    actorKind: "user" as const,
    action: audit.action,
    entityType: audit.entityType,
    entityId: audit.entityId,
    before: audit.before,
    after: audit.after,
    requestId: audit.requestId,
  };
}

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

export function createDrizzleOfferRepository(db: Database): OfferRepository {
  const withStartup = () =>
    db.select({ offer: offers, startup: startups }).from(offers).innerJoin(startups, eq(offers.startupId, startups.id));

  const findById = async (id: string): Promise<OfferWithStartup | null> => {
    const rows = await withStartup().where(eq(offers.id, id)).limit(1);
    return rows[0] ?? null;
  };

  return {
    async findStartupByOwner(userId) {
      const rows = await db.select().from(startups).where(eq(startups.ownerUserId, userId)).limit(1);
      return rows[0] ?? null;
    },

    async insertOffer(values: NewOfferRow, audit: AuditEntry): Promise<OfferRow> {
      try {
        const row = await db.transaction(async (tx) => {
          const [inserted] = await tx.insert(offers).values(values).returning();
          await tx.insert(auditLog).values(auditRow(audit));
          return inserted;
        });
        if (!row) throw new Error("insert returned no row");
        return row;
      } catch (error) {
        throw uniqueViolationOf(error) ?? error;
      }
    },

    async findOfferBySlug(slug) {
      const rows = await withStartup().where(eq(offers.slug, slug)).limit(1);
      return rows[0] ?? null;
    },

    findOfferById: findById,

    async listLiveOffers(filters: ListFilters, cursor: Cursor | null, limit: number): Promise<OfferWithStartup[]> {
      const conditions: (SQL | undefined)[] = [eq(offers.status, "live")];
      if (filters.format) conditions.push(sql`${offers.contentFormats} @> ARRAY[${filters.format}]::text[]`);
      if (filters.region) conditions.push(sql`${offers.targetRegions} @> ARRAY[${filters.region}]::text[]`);
      if (filters.language) conditions.push(sql`${offers.targetLanguages} @> ARRAY[${filters.language}]::text[]`);
      if (filters.platform) conditions.push(sql`${offers.platforms} @> ARRAY[${filters.platform}]::text[]`);
      if (filters.beginner === true) conditions.push(eq(offers.beginnerFriendly, true));
      if (cursor) {
        conditions.push(
          or(
            lt(offers.createdAt, cursor.createdAt),
            and(eq(offers.createdAt, cursor.createdAt), lt(offers.id, cursor.id)),
          ),
        );
      }
      return withStartup()
        .where(and(...conditions))
        .orderBy(desc(offers.createdAt), desc(offers.id))
        .limit(limit);
    },

    async isPixelVerified(startupId) {
      const rows = await db
        .select({ verifiedAt: pixelSites.verifiedAt })
        .from(pixelSites)
        .where(eq(pixelSites.startupId, startupId))
        .limit(1);
      return rows[0]?.verifiedAt != null;
    },

    async hasFoundingListing(startupId) {
      const rows = await db
        .select({ id: offers.id })
        .from(offers)
        .where(and(eq(offers.startupId, startupId), eq(offers.isFoundingListing, true)))
        .limit(1);
      return rows.length > 0;
    },

    // One statement: the next number is max + 1 and must stay within the cohort. The unique
    // constraint on founding_partner_number settles two startups racing for the same number:
    // the loser retries and, if the cohort filled meanwhile, gets null.
    async claimFoundingNumber(startupId, cohortSize) {
      for (let attempt = 0; attempt < CLAIM_ATTEMPTS; attempt += 1) {
        try {
          const result = await db.execute(sql`
            update startups
            set founding_partner_number = n.next
            from (select coalesce(max(founding_partner_number), 0) + 1 as next from startups) n
            where startups.id = ${startupId}
              and startups.founding_partner_number is null
              and n.next <= ${cohortSize}
            returning startups.founding_partner_number as founding_partner_number
          `);
          const claimed = rowsOf(result)[0];
          if (claimed) return Number(claimed.founding_partner_number);
          // Nothing updated: the startup already has a number (claimed by a parallel
          // request) or the cohort is full.
          const current = await db
            .select({ number: startups.foundingPartnerNumber })
            .from(startups)
            .where(eq(startups.id, startupId))
            .limit(1);
          return current[0]?.number ?? null;
        } catch (error) {
          if (uniqueViolationOf(error)) continue;
          throw error;
        }
      }
      throw new Error("could not claim a founding number after repeated conflicts");
    },

    // One statement, so it is atomic: the UPDATE and the audit INSERT cannot be separated.
    // The UPDATE only matches a draft, so a lost race changes nothing, and the audit row is
    // built from the rows the UPDATE actually changed, so it can never describe a change that
    // did not happen. For a founding listing the UPDATE also refuses when the startup already
    // has a different founding listing (a parallel publish of another offer). A data-modifying
    // WITH always runs to completion even though the final SELECT does not read it.
    async publishOffer(change: PublishChange): Promise<OfferRow | null> {
      const { audit } = change;
      const result = await db.execute(sql`
        with updated as (
          update offers
          set status = 'live',
              listing_starts_at = ${change.listingStartsAt.toISOString()}::timestamptz,
              listing_ends_at = ${change.listingEndsAt.toISOString()}::timestamptz,
              is_founding_listing = ${change.isFoundingListing}::boolean
          where id = ${change.offerId}::uuid
            and status = 'draft'
            and (
              not ${change.isFoundingListing}::boolean
              or not exists (
                select 1 from offers other
                where other.startup_id = offers.startup_id and other.is_founding_listing and other.id <> offers.id
              )
            )
          returning id
        ),
        logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${audit.actorUserId}::uuid, 'user', ${audit.action}, ${audit.entityType}, updated.id,
                 ${JSON.stringify(audit.before)}::jsonb, ${JSON.stringify(audit.after)}::jsonb, ${audit.requestId}
          from updated
        )
        select id from updated
      `);
      const changed = rowsOf(result)[0];
      if (!changed) return null;
      const row = await findById(String(changed.id));
      return row?.offer ?? null;
    },
  };
}
