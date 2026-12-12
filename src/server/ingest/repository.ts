// The ingest port. Event ingest has no signed-in user (the credential is the signature or the registered
// Origin), so every database access sits behind this one interface. The Drizzle implementation is the only
// module that writes SQL for it, so it can move to the ADR-042 system path (withSystem) in one place.

export type SiteRecord = {
  siteId: string;
  startupId: string;
  domains: string[];
  secretEnc: Buffer;
  secretPrevEnc: Buffer | null;
  secretRotatedAt: Date | null;
};

// The link a click token belongs to, for this startup only.
export type RefLookup = { linkId: string; clickToken: string; firstClickAt: Date | null };

export type NewConversion = {
  siteId: string;
  startupId: string;
  linkId: string | null;
  clickToken: string | null;
  eventId: string;
  eventType: string;
  occurredAt: Date;
  receivedAt: Date;
  source: "pixel" | "server";
  evidenceClass: "instrumented_client_event" | "server_verified";
  userRef: string | null;
  emailSha256: string | null;
  valueCents: number | null;
  excludedReason: string | null;
};

export type DroppedWindow = { windowStart: Date; dropped: number };

export interface IngestRepository {
  findSite(siteId: string): Promise<SiteRecord | null>;
  // Counts one authenticated event in the startup's current window. `allowed` is false once the window is full;
  // that event is then counted as dropped and not stored.
  consumeRateWindow(startupId: string, windowStart: Date, limit: number): Promise<{ allowed: boolean }>;
  lookupRef(startupId: string, clickToken: string): Promise<RefLookup | null>;
  // `duplicate` when the event id, the (link, click token, type) or the (site, user_ref, type) was seen already.
  insertConversion(event: NewConversion): Promise<"inserted" | "duplicate">;
  // Records that the site was heard from; `verified` also sets verified_at the first time (a verify event).
  markSiteSeen(siteId: string, now: Date, verified: boolean): Promise<void>;
  droppedSince(startupId: string, since: Date): Promise<DroppedWindow[]>;
}
