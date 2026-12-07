// What the scheduled tick changes (PRD 10.11). Every method is one statement that selects its due
// rows with FOR UPDATE SKIP LOCKED, so two overlapping ticks never handle the same row, and
// re-running it finds nothing new.

export type AutoCloseChange = {
  from: string;
  to: string;
  // Applications created at or before this are overdue.
  cutoff: Date;
  now: Date;
  limit: number;
  requestId: string;
};

export type ExpireOffersChange = {
  from: readonly string[];
  to: string;
  now: Date;
  limit: number;
  requestId: string;
};

export type ExtendOffersChange = {
  from: string;
  now: Date;
  extendMs: number;
  limit: number;
  requestId: string;
};

export interface TickRepository {
  // submitted -> auto_closed for applications older than the cutoff, one `no_response_7d` founder
  // reliability event and one audit row each. Returns the application ids.
  autoCloseApplications(change: AutoCloseChange): Promise<string[]>;
  // live|filled -> expired when listing_ends_at has passed and the offer has an application or its
  // extension is used. Returns the offer ids.
  expireOffers(change: ExpireOffersChange): Promise<string[]>;
  // live offers past listing_ends_at with no application and an unused extension: listing_ends_at
  // moves on by extendMs and extension_used becomes true. Returns the offer ids.
  extendOffers(change: ExtendOffersChange): Promise<string[]>;
}
