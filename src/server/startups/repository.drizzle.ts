import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { auditLog, startups, users } from "@/db/schema";
import { auditRow, uniqueViolationOf } from "@/server/offers/repository.drizzle";
import type { AuditEntry } from "@/server/offers/repository";
import type { NewStartupRow, StartupChanges, StartupRepository, StartupRow } from "@/server/startups/repository";

// The only module that writes SQL for startups. The driver is node-postgres (ADR-041):
// `db.transaction` and a single statement are how a change and its audit row stay together
// (PRD 10.5).

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

export function createDrizzleStartupRepository(db: Database): StartupRepository {
  const findByOwner = async (userId: string): Promise<StartupRow | null> => {
    const rows = await db.select().from(startups).where(eq(startups.ownerUserId, userId)).limit(1);
    return rows[0] ?? null;
  };

  return {
    findStartupByOwner: findByOwner,

    async insertStartup(values: NewStartupRow, audit: AuditEntry): Promise<StartupRow> {
      try {
        const row = await db.transaction(async (tx) => {
          const [inserted] = await tx.insert(startups).values(values).returning();
          await tx.update(users).set({ isFounder: true }).where(eq(users.id, values.ownerUserId));
          await tx.insert(auditLog).values(auditRow(audit));
          return inserted;
        });
        if (!row) throw new Error("insert returned no row");
        return row;
      } catch (error) {
        throw uniqueViolationOf(error) ?? error;
      }
    },

    // One statement, so it is atomic: the UPDATE and the audit INSERT cannot be separated, and
    // the audit row is built from the row the UPDATE actually changed.
    async updateStartup(ownerUserId: string, changes: StartupChanges, audit: AuditEntry): Promise<StartupRow | null> {
      const result = await db.execute(sql`
        with updated as (
          update startups
          set name = ${changes.name},
              website_url = ${changes.websiteUrl},
              pitch = ${changes.pitch},
              country = ${changes.country}
          where owner_user_id = ${ownerUserId}::uuid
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
      if (!rowsOf(result)[0]) return null;
      return findByOwner(ownerUserId);
    },
  };
}
