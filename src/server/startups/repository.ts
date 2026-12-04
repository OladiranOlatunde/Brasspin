import type { startups } from "@/db/schema";
import type { AuditEntry } from "@/server/offers/repository";

export type StartupRow = typeof startups.$inferSelect;
export type NewStartupRow = typeof startups.$inferInsert;

// The columns PUT /startups/me may change. The slug, owner and founding number never change here.
export type StartupChanges = { name: string; websiteUrl: string; pitch: string | null; country: string | null };

export interface StartupRepository {
  findStartupByOwner(userId: string): Promise<StartupRow | null>;
  // Inserts the startup, sets users.is_founder, and writes the audit row, in one transaction.
  // Throws UniqueViolation on a duplicate slug or a second startup for the same owner.
  insertStartup(values: NewStartupRow, audit: AuditEntry): Promise<StartupRow>;
  // Updates the owner's startup and writes the audit row in one transaction. Returns null
  // when the owner has no startup (then nothing is written).
  updateStartup(ownerUserId: string, changes: StartupChanges, audit: AuditEntry): Promise<StartupRow | null>;
}
