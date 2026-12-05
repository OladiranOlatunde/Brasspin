import type { UaClass } from "@/server/domain/tracking/classify";
import type { WrapperRecord } from "@/server/tracking/wrapper";

// A link as the redirect needs it, read in one query.
export type TrackedLink = {
  linkId: string;
  destinationUrl: string;
  revokedAt: Date | null;
  dealStatus: string;
  linkMode: string;
  offerSlug: string;
};

export type ClickKind = "direct_click" | "outbound_click";

export type NewClick = {
  linkId: string;
  kind: ClickKind;
  ipHash: string;
  uaClass: UaClass;
  clickToken: string;
  occurredAt: Date;
  // The repository marks the click unique only if the same link and ip_hash have no click in
  // this many minutes before it (PRD 10.8.1 step 4, C-20).
  dedupeMinutes: number;
};

export interface TrackingRepository {
  // Case is already normalised by the caller. Null when no link has this code.
  findLinkByCode(code: string): Promise<TrackedLink | null>;
  // Everything the link page shows, for a code already normalised. Null when no link has it.
  findWrapperByCode(code: string): Promise<WrapperRecord | null>;
  // Appends one row to click_events. is_unique is decided inside the insert, so no read is needed.
  recordClick(click: NewClick): Promise<void>;
}
