// What the deliverable workflow reads and writes (PRD US-06, 10.5.4, 10.6.3).

export type DeliverableContext = {
  deliverableId: string;
  dealId: string;
  status: string;
  dueAt: Date;
  draftUrl: string | null;
  firstPostedAt: Date | null;
  fixRequestedAt: Date | null;
  dealStatus: string;
  creatorUserId: string;
  founderUserId: string;
  requireDraftLink: boolean;
  disclosureRequired: boolean;
  // The platforms the offer lists, or null when it lists none.
  offerPlatforms: string[] | null;
};

export type NewPost = {
  id: string;
  platform: string;
  url: string;
  postedAt: Date;
  disclosureAttested: boolean;
  ownerVerified: boolean;
  // A resubmission of the same URL moves its posted_at forward instead of failing, so the founder's
  // 3-day review clock restarts. A new cross-post of a URL already logged is a UniqueViolation.
  refreshIfExists: boolean;
};

export type DeliverableChange = {
  deliverableId: string;
  from: string;
  to: string;
  // The deal must still be in this status (the deliverable workflow runs only while it is active).
  dealStatus: string;
  // Fields to set. `undefined` leaves the column alone.
  draftUrl?: string;
  firstPostedAt?: Date;
  approvedAt?: Date;
  fixRequestedAt?: Date;
  post?: NewPost;
  audit: {
    actorUserId: string | null;
    actorKind: "user" | "system";
    action: string;
    // Free-form detail for the audit row (a reviewer's note lives only here: no column holds it).
    detail: Record<string, unknown>;
    requestId: string;
  };
};

export type SilenceChange = {
  from: string;
  to: string;
  // Rows whose clock started at or before this are overdue.
  cutoff: Date;
  dealStatus: string;
  now: Date;
  limit: number;
  requestId: string;
};

export type ExtensionRecord = {
  status: string;
  requestedDays: number;
  requestedAt: Date;
  decidedAt: Date | null;
};

export type ExtensionRequest = {
  deliverableId: string;
  extensionId: string;
  days: number;
  now: Date;
  // The deliverable must be in one of these (work not yet posted), the deal in `dealStatus`, and the
  // due date still ahead of `now`.
  eligibleStatuses: readonly string[];
  dealStatus: string;
  actorUserId: string;
  requestId: string;
};

export type ExtensionDecision = {
  deliverableId: string;
  // The request must still be in `from`; it becomes `to`.
  from: string;
  to: string;
  // Days added to the due date (0 for a decline).
  grantDays: number;
  dealStatus: string;
  now: Date;
  actorUserId: string;
  requestId: string;
};

export type AutoGrantChange = {
  from: string;
  to: string;
  // Requests made at or before this have waited long enough.
  cutoff: Date;
  maxDays: number;
  dealStatus: string;
  now: Date;
  limit: number;
  requestId: string;
};

export interface DeliverableRepository {
  findDeliverable(deliverableId: string): Promise<DeliverableContext | null>;
  // One atomic change: the status move, the field updates, the post (if any) and an audit row.
  // Applies only while the deliverable is still `from` and the deal is still `dealStatus`.
  // Returns false when nothing changed.
  // Throws UniqueViolation when a post's URL is already logged for the deliverable.
  applyChange(change: DeliverableChange): Promise<boolean>;
  // posted -> approved for deliverables whose newest post is older than the cutoff (tick T5).
  approveOnSilence(change: SilenceChange): Promise<string[]>;
  // fix_requested -> rejected for deliverables whose fix was requested before the cutoff (tick T6).
  rejectOnSilence(change: SilenceChange): Promise<string[]>;
  findExtension(deliverableId: string): Promise<ExtensionRecord | null>;
  // Stores a request. Returns false when nothing was stored: the deliverable moved on, the due date
  // passed, or a request already exists (one per deliverable). Writes an audit row with it.
  requestExtension(request: ExtensionRequest): Promise<boolean>;
  // Decides a request still in `from`, adds the days to the deliverable's due date, writes an audit
  // row. Returns the due date after the decision, or null when nothing changed.
  decideExtension(decision: ExtensionDecision): Promise<Date | null>;
  // Founder silence (tick T-ext): requests older than the cutoff become `to`, with min(requested,
  // maxDays) days added. Returns the deliverable ids.
  autoGrantExtensions(change: AutoGrantChange): Promise<string[]>;
}
