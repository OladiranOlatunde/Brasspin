export type DuePost = { postId: string; deliverableId: string; url: string; disclosureRequired: boolean };

export type DueQuery = {
  // Only deliverables in these statuses, on a deal in `dealStatus`.
  deliverableStatuses: readonly string[];
  dealStatus: string;
  // Posts logged at or after this.
  postedSince: Date;
  // A post last checked after this is left alone; a post found live is never listed again.
  recheckBefore: Date;
  limit: number;
};

export type LiveCheckRecord = {
  postId: string;
  deliverableId: string;
  videoId: string;
  // null when the API could not be asked.
  live: boolean | null;
  disclosureFound: boolean | null;
  reason: string;
  requestId: string;
  checkedAt: Date;
};

export interface LiveCheckRepository {
  listDue(query: DueQuery): Promise<DuePost[]>;
  // One statement: live_checked_at and live_status on the post, the video id when not yet set, and an audit row.
  record(record: LiveCheckRecord): Promise<void>;
}
