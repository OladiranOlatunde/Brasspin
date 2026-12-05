export type DuePost = { postId: string; deliverableId: string; url: string; disclosureRequired: boolean };

export type DueQuery = {
  // Only deliverables in these statuses, on a deal in `dealStatus`.
  deliverableStatuses: readonly string[];
  dealStatus: string;
  // Posts logged at or after this.
  postedSince: Date;
  // A post last checked after this is left alone, unless the check found it live (then never again).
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
};

export interface LiveCheckRepository {
  listDue(query: DueQuery): Promise<DuePost[]>;
  // One statement: an audit row, and the video id kept on the post when it is not yet set.
  record(record: LiveCheckRecord): Promise<void>;
}
