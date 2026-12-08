import type { offers, startups } from "@/db/schema";
import type { Cursor } from "@/server/offers/cursor";

export type OfferRow = typeof offers.$inferSelect;
export type NewOfferRow = typeof offers.$inferInsert;
export type StartupRow = typeof startups.$inferSelect;

export type OfferWithStartup = { offer: OfferRow; startup: StartupRow };

// One audit_log row, written in the same transaction as the change it describes
// (PRD 10.5: every transition is a named function that writes an audit row).
export type AuditEntry = {
  actorUserId: string;
  action: string;
  entityType: "offer" | "startup" | "application" | "creator" | "deal";
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  requestId: string;
};

export type ListFilters = {
  format?: string;
  region?: string;
  language?: string;
  platform?: string;
  beginner?: boolean;
};

export class UniqueViolation extends Error {
  readonly constraint: string;

  constructor(constraint: string) {
    super(`unique violation: ${constraint}`);
    this.name = "UniqueViolation";
    this.constraint = constraint;
  }
}

export interface OfferRepository {
  findStartupByOwner(userId: string): Promise<StartupRow | null>;
  // Inserts the offer and its audit row in one transaction. Throws UniqueViolation on a
  // duplicate slug.
  insertOffer(values: NewOfferRow, audit: AuditEntry): Promise<OfferRow>;
  findOfferBySlug(slug: string): Promise<OfferWithStartup | null>;
  findOfferById(id: string): Promise<OfferWithStartup | null>;
  // Live offers only, newest first. Returns up to `limit` rows.
  listLiveOffers(filters: ListFilters, cursor: Cursor | null, limit: number): Promise<OfferWithStartup[]>;
  isPixelVerified(startupId: string): Promise<boolean>;
}
