import { LIVE_CHECK_MAX_AGE_DAYS, LIVE_CHECK_RECHECK_HOURS } from "@/config/constants";
import { evaluateLive } from "@/server/youtube/evaluate";
import type { YoutubeClient } from "@/server/youtube/client";
import type { LiveCheckRepository } from "@/server/youtube/repository";
import { youtubeVideoId } from "@/server/youtube/video-id";

// The tick step that checks logged YouTube posts (founder decision 3, 5 Dec 2026). Every other
// platform stays creator-reported. The check never changes a deliverable's status: it records what
// YouTube says, for the founder to read. A post YouTube cannot find is not rejected here.

export type LiveCheckDeps = {
  repo: LiveCheckRepository;
  // Null when no API key is configured: the step does nothing and every post stays creator-reported.
  client: YoutubeClient | null;
  now: () => Date;
};

export type LiveCheckRun = {
  // The deliverable statuses to look at (the caller reads them from the deliverable machine) and the active-deal status.
  deliverableStatuses: readonly string[];
  dealStatus: string;
  limit: number;
  requestId: string;
  // Asked before each post. True means the time budget is spent: stop now. Posts not reached have no record
  // yet, so they are still due on the next tick (nothing is lost, nothing is marked checked).
  shouldStop?: () => boolean;
};

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

// Returns how many posts were checked (asked about and recorded).
export async function runLiveChecks(deps: LiveCheckDeps, run: LiveCheckRun): Promise<number> {
  if (deps.client === null) return 0;
  const now = deps.now();
  const due = await deps.repo.listDue({
    deliverableStatuses: run.deliverableStatuses,
    dealStatus: run.dealStatus,
    postedSince: new Date(now.getTime() - LIVE_CHECK_MAX_AGE_DAYS * DAY_MS),
    recheckBefore: new Date(now.getTime() - LIVE_CHECK_RECHECK_HOURS * HOUR_MS),
    limit: run.limit,
  });
  let checked = 0;
  for (const post of due) {
    if (run.shouldStop?.()) break;
    const videoId = youtubeVideoId(post.url);
    // A link that is not a recognisable video (a channel page, say) cannot be checked. Record that
    // once so it is not tried every tick.
    if (videoId === null) {
      await deps.repo.record({ postId: post.postId, deliverableId: post.deliverableId, videoId: "", live: null, disclosureFound: null, reason: "not_a_video_link", requestId: run.requestId, checkedAt: now });
      checked += 1;
      continue;
    }
    const result = await deps.client.inspect(videoId);
    if (result.kind === "error") {
      await deps.repo.record({ postId: post.postId, deliverableId: post.deliverableId, videoId, live: null, disclosureFound: null, reason: `api_${result.reason}`, requestId: run.requestId, checkedAt: now });
      // A quota or key problem fails every call: stop and try again next tick.
      if (result.reason === "http") return checked + 1;
      checked += 1;
      continue;
    }
    const verdict = evaluateLive(result.kind === "found" ? result.info : null, { disclosureRequired: post.disclosureRequired });
    await deps.repo.record({ postId: post.postId, deliverableId: post.deliverableId, videoId, live: verdict.live, disclosureFound: verdict.disclosureFound, reason: verdict.reason, requestId: run.requestId, checkedAt: now });
    checked += 1;
  }
  return checked;
}
