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
} from "@/server/offers/repository";

// The only module that writes SQL for offers. Everything above it talks to the
// OfferRepository interface. The driver is node-postgres (ADR-041); `db.transaction` runs its
// statements in one transaction, which is how a change and its audit row stay together (PRD 10.5).

const UNIQUE_VIOLATION = "23505";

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
  };
}
