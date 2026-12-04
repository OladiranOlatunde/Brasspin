import { UniqueViolation, type AuditEntry } from "@/server/offers/repository";
import type { NewStartupRow, StartupChanges, StartupRepository, StartupRow } from "@/server/startups/repository";

// An in-memory StartupRepository for tests. It behaves like the Drizzle one where it matters:
// unique slugs, one startup per owner, the founder flag set on insert, and an audit row written
// only when a change happened.

export class FakeStartupRepository implements StartupRepository {
  readonly startups = new Map<string, StartupRow>();
  readonly founders = new Set<string>();
  readonly audit: AuditEntry[] = [];
  // Runs before an insert, so a test can slip a competing row in first (a parallel request).
  beforeInsert: (() => void) | null = null;
  insertAttempts = 0;

  addStartup(row: StartupRow): void {
    this.startups.set(row.id, row);
  }

  async findStartupByOwner(userId: string): Promise<StartupRow | null> {
    return [...this.startups.values()].find((row) => row.ownerUserId === userId) ?? null;
  }

  async insertStartup(values: NewStartupRow, audit: AuditEntry): Promise<StartupRow> {
    this.insertAttempts += 1;
    this.beforeInsert?.();
    const all = [...this.startups.values()];
    if (all.some((row) => row.ownerUserId === values.ownerUserId)) throw new UniqueViolation("startups_one_per_owner");
    if (all.some((row) => row.slug === values.slug)) throw new UniqueViolation("startups_slug_unique");
    const row: StartupRow = {
      id: values.id ?? crypto.randomUUID(),
      ownerUserId: values.ownerUserId,
      slug: values.slug,
      name: values.name,
      websiteUrl: values.websiteUrl,
      pitch: values.pitch ?? null,
      logoKey: values.logoKey ?? null,
      country: values.country ?? null,
      foundingPartnerNumber: values.foundingPartnerNumber ?? null,
      createdAt: values.createdAt ?? new Date(),
      medianReplyHours: null,
    };
    this.startups.set(row.id, row);
    this.founders.add(values.ownerUserId);
    this.audit.push(audit);
    return row;
  }

  async updateStartup(ownerUserId: string, changes: StartupChanges, audit: AuditEntry): Promise<StartupRow | null> {
    const existing = await this.findStartupByOwner(ownerUserId);
    if (!existing) return null;
    const row: StartupRow = { ...existing, ...changes };
    this.startups.set(row.id, row);
    this.audit.push(audit);
    return row;
  }
}
