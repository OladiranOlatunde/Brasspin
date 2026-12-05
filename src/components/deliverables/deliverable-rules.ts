import { isHttpsUrl } from "@/components/flows/offer-builder/offer-validation";
import { DELIVERABLE_LIMITS } from "./deliverable-limits";
import type { Deliverable, PostPlatform } from "./deliverable-types";

export type NextStep = "submit_draft" | "log_post" | "resubmit_post" | "add_numbers" | "waiting" | "none";

const NUMBERS_NEEDED = new Set(["needs_creator_numbers", "private_video", "creator_may_add"]);

// What the creator has to do next, read from the PRD 10.5.4 transitions. A deliverable that needs a draft is not
// posted before the draft is approved (an assumption: the PRD lists "pending|draft_approved" for the post step and
// "pending to draft_submitted" for offers that require a draft; see the PR).
export function nextStep(deliverable: Deliverable): NextStep {
  if (deliverable.evidence && NUMBERS_NEEDED.has(deliverable.evidence.state) && deliverable.posts.length > 0) {
    return "add_numbers";
  }
  switch (deliverable.state) {
    case "pending":
      return deliverable.requireDraft ? "submit_draft" : "log_post";
    case "changes_requested":
      return "submit_draft";
    case "draft_approved":
      return "log_post";
    case "fix_requested":
      return "resubmit_post";
    case "draft_submitted":
    case "posted":
      return "waiting";
    case "approved":
    case "rejected":
    case "lapsed":
      return "none";
  }
}

// US-06 edge case: each cross-post is added as a post of the same deliverable.
export function canAddCrossPost(deliverable: Deliverable): boolean {
  return deliverable.state === "posted" || deliverable.state === "approved";
}

const PLATFORM_HOSTS: Record<Exclude<PostPlatform, "other">, readonly string[]> = {
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"],
  tiktok: ["tiktok.com", "www.tiktok.com", "vm.tiktok.com"],
  instagram: ["instagram.com", "www.instagram.com"],
  x: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
};

// "Is it a valid https URL on a supported platform" (PRD US-06). "other" accepts any https link.
export function platformMatchesUrl(url: string, platform: PostPlatform): boolean {
  if (!isHttpsUrl(url)) return false;
  if (platform === "other") return true;
  return PLATFORM_HOSTS[platform].includes(new URL(url).hostname.toLowerCase());
}

export type DeliverableErrorKey =
  | "dv.err.link"
  | "dv.err.link.dupe"
  | "dv.err.platform.choose"
  | "dv.err.platform.unlisted"
  | "dv.err.platform.mismatch"
  | "dv.err.disclosure";

export type DraftErrors = Partial<Record<"link", DeliverableErrorKey>>;
export type PostErrors = Partial<Record<"link" | "platform" | "disclosure", DeliverableErrorKey>>;

export type PostForm = { url: string; platform: PostPlatform | null; disclosed: boolean };

export function validateDraftLink(link: string): DraftErrors {
  const value = link.trim();
  return value.length > DELIVERABLE_LIMITS.LINK_MAX || !isHttpsUrl(value) ? { link: "dv.err.link" } : {};
}

// UX only. The server revalidates with the same rules (AGENTS.md section 4.4).
export function validatePostForm(form: PostForm, deliverable: Deliverable): PostErrors {
  const errors: PostErrors = {};
  const url = form.url.trim();
  if (url.length > DELIVERABLE_LIMITS.LINK_MAX || !isHttpsUrl(url)) errors.link = "dv.err.link";
  else if (deliverable.posts.some((post) => post.url === url)) errors.link = "dv.err.link.dupe";

  if (form.platform === null) errors.platform = "dv.err.platform.choose";
  else if (!deliverable.platformsAllowed.includes(form.platform)) errors.platform = "dv.err.platform.unlisted";
  else if (errors.link === undefined && !platformMatchesUrl(url, form.platform)) errors.platform = "dv.err.platform.mismatch";

  if (deliverable.disclosureRequired && !form.disclosed) errors.disclosure = "dv.err.disclosure";
  return errors;
}
