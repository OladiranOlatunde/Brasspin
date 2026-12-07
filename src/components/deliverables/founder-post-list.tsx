import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { Card } from "@/components/kit/card";
import { formatDay } from "@/components/offers/format-day";
import { platformLabel } from "./deliverable-labels";
import type { LoggedPost } from "./deliverable-types";
import { EvidenceLabel } from "./evidence-label";
import { postVerdict } from "./post-verdict";

function Verdict({ post }: { post: LoggedPost }) {
  const verdict = postVerdict(post);
  switch (verdict.kind) {
    case "live":
    case "not_live":
      return <EvidenceLabel kind={verdict.kind} checkedOn={verdict.checkedOn} />;
    case "pending":
    case "unchecked":
    case "reported":
      return <EvidenceLabel kind={verdict.kind} />;
  }
}

// What the founder sees for each logged post: the platform, the link, and where the "is it live" answer came from.
// Every post carries one label, so "Live on YouTube" is never the only thing a founder learns to read as proof.
export function FounderPostList({ posts }: { posts: readonly LoggedPost[] }) {
  if (posts.length === 0) return <p className="text-body text-ink-soft">{copy["dv.founder.posts.empty"]}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {posts.map((post) => (
        <li key={post.url}>
          <Card className="flex flex-col gap-2">
          <p className="text-label text-ink">
            {platformLabel(post.platform)}
            <span className="ml-2 text-caption text-ink-muted">{fillCopy(copy["dv.founder.posts.posted"], { date: formatDay(post.postedOn) })}</span>
          </p>
          <div>
            <Verdict post={post} />
          </div>
          {postVerdict(post).kind === "reported" ? <p className="text-caption text-ink-muted">{copy["dv.ev.other.note"]}</p> : null}
          <a
            href={post.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex min-h-11 items-center self-start text-label text-brand underline underline-offset-2"
          >
            {copy["dv.founder.posts.open"]}
          </a>
          </Card>
        </li>
      ))}
    </ul>
  );
}
