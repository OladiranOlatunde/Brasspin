import type { DealDeliverables, Deliverable, DeliverableEvidence, LoggedPost } from "./deliverable-types";

// A sample deal with one deliverable in every state, so every screen can be reviewed. Written against 2026-12-03
// (the dashboards' sample date). The startup and every link are invented. Nothing here is real.
export const SAMPLE_DEAL_ID = "sample";

const YT: LoggedPost = { url: "https://www.youtube.com/watch?v=sample01", platform: "youtube", postedOn: "2026-11-20", liveCheck: { status: "live", checkedOn: "2026-12-01" } };
const TT: LoggedPost = { url: "https://www.tiktok.com/@dana/video/1001", platform: "tiktok", postedOn: "2026-11-24" };
const X: LoggedPost = { url: "https://x.com/dana/status/2002", platform: "x", postedOn: "2026-11-22" };

function item(n: number, over: Partial<Deliverable> & Pick<Deliverable, "state">): Deliverable {
  return {
    n,
    format: "Video",
    dueOn: "2026-12-19",
    mustShow: "The tool running in a real terminal session.",
    mustAvoid: "No claims about speed in numbers.",
    disclosureRequired: true,
    requireDraft: false,
    platformsAllowed: ["youtube", "tiktok", "instagram", "x"],
    trackingCode: "dana-pocketbook",
    posts: [],
    ...over,
  };
}

function evidence(over: DeliverableEvidence): DeliverableEvidence {
  return over;
}

export const MOCK_DEAL: DealDeliverables = {
  dealId: SAMPLE_DEAL_ID,
  startupName: "Pocketbook",
  offerTitle: "CLI review",
  deliverables: [
    item(1, { state: "pending", dueOn: "2026-12-19" }),
    item(2, { state: "pending", requireDraft: true, dueOn: "2026-12-12" }),
    item(3, { state: "draft_submitted", requireDraft: true, draftLink: "https://www.loom.com/share/sample03" }),
    item(4, {
      state: "changes_requested",
      requireDraft: true,
      dueOn: "2026-12-08",
      draftLink: "https://www.loom.com/share/sample04",
      founderNote: "Show the install step earlier, before the first result.",
    }),
    item(5, { state: "draft_approved", requireDraft: true, draftLink: "https://www.loom.com/share/sample05" }),
    item(6, {
      state: "posted",
      dueOn: "2026-12-01",
      posts: [{ url: "https://www.youtube.com/watch?v=sample06", platform: "youtube", postedOn: "2026-12-01" }],
      evidence: evidence({ state: "window_open", windowEndsOn: "2026-12-15" }),
    }),
    item(7, {
      state: "fix_requested",
      dueOn: "2026-11-28",
      posts: [{ url: "https://www.tiktok.com/@dana/video/1007", platform: "tiktok", postedOn: "2026-11-30" }],
      founderNote: "The disclosure isn't visible in the first three seconds.",
      fixDueOn: "2026-12-05",
    }),
    item(8, {
      state: "approved",
      dueOn: "2026-11-25",
      posts: [TT],
      evidence: evidence({ state: "needs_creator_numbers", windowEndsOn: "2026-12-02" }),
    }),
    item(9, { state: "rejected", dueOn: "2026-11-20", posts: [X] }),
    item(10, { state: "lapsed", dueOn: "2026-11-15" }),
    item(11, {
      state: "approved",
      dueOn: "2026-11-18",
      posts: [YT],
      evidence: evidence({ state: "api_verified", windowEndsOn: "2026-12-01" }),
    }),
    item(12, {
      state: "approved",
      dueOn: "2026-11-18",
      posts: [{ ...YT, url: "https://www.youtube.com/watch?v=sample12" }],
      evidence: evidence({ state: "api_retrying", windowEndsOn: "2026-12-03" }),
    }),
    item(13, {
      state: "approved",
      dueOn: "2026-11-18",
      posts: [{ ...YT, url: "https://www.youtube.com/watch?v=sample13" }],
      evidence: evidence({ state: "creator_may_add", windowEndsOn: "2026-11-30" }),
    }),
    item(14, {
      state: "approved",
      dueOn: "2026-11-18",
      posts: [{ ...YT, url: "https://www.youtube.com/watch?v=sample14" }],
      evidence: evidence({ state: "private_video", windowEndsOn: "2026-12-01" }),
    }),
    item(15, {
      state: "approved",
      dueOn: "2026-11-18",
      posts: [X],
      evidence: evidence({ state: "creator_submitted", views: 4200, fileCount: 2, windowEndsOn: "2026-12-01", submittedOn: "2026-12-01" }),
    }),
  ],
};

export function findMockDeal(dealId: string): DealDeliverables | null {
  return dealId === SAMPLE_DEAL_ID ? MOCK_DEAL : null;
}

export function findMockDeliverable(dealId: string, n: string): { deal: DealDeliverables; deliverable: Deliverable } | null {
  const deal = findMockDeal(dealId);
  if (!deal || !/^\d{1,3}$/.test(n)) return null;
  const deliverable = deal.deliverables.find((d) => d.n === Number(n));
  return deliverable ? { deal, deliverable } : null;
}
