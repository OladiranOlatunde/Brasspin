import type { LoggedPost } from "./deliverable-types";

// What a founder is told about one logged post. Only YouTube posts are ever checked, and the check says whether the
// post is live, never how many views it has or who owns it. Every other platform is the creator's own word.
export type PostVerdict =
  | { kind: "live"; checkedOn: string }
  | { kind: "not_live"; checkedOn: string }
  | { kind: "unchecked"; checkedOn: string } // the check ran but could not answer
  | { kind: "pending" } // a YouTube post that has not been checked yet
  | { kind: "reported" };

export function postVerdict(post: Pick<LoggedPost, "platform" | "liveCheck">): PostVerdict {
  if (post.platform !== "youtube") return { kind: "reported" };
  if (!post.liveCheck) return { kind: "pending" };
  const { status, checkedOn } = post.liveCheck;
  return { kind: status === "unknown" ? "unchecked" : status, checkedOn };
}
