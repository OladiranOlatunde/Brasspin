import Link from "next/link";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatDay } from "@/components/offers/format-day";
import { InlineNotice } from "@/components/kit/inline-notice";
import { buttonStyles } from "@/components/ui/button-styles";
import { DELIVERABLE_LIMITS } from "./deliverable-limits";
import { formatCount, itemLabel, platformLabel } from "./deliverable-labels";
import { deliverablesHref } from "./deliverable-tasks";
import type { Deliverable } from "./deliverable-types";
import { EvidenceForm } from "./evidence-form";
import { EvidenceLabel } from "./evidence-label";

type EvidencePanelProps = { dealId: string; startupName: string; deliverable: Deliverable };

function ViewsLine({ views }: { views: number | undefined }) {
  if (views === undefined) return null;
  return <p className="num text-num-xl text-ink">{fillCopy(copy["dv.ev.views.line"], { views: formatCount(views) })}</p>;
}

// US-09, one screen per evidence state: still measuring, read from the API, the API failing, and the three ways the
// creator is asked for their own numbers. Every number carries its source.
export function EvidencePanel({ dealId, startupName, deliverable }: EvidencePanelProps) {
  const evidence = deliverable.evidence;
  if (!evidence) return null;
  const platform = deliverable.posts[0] ? platformLabel(deliverable.posts[0].platform) : "";
  const back = (
    <Link href={deliverablesHref(dealId)} className="inline-flex min-h-11 items-center self-start text-label text-brand underline underline-offset-2">
      {copy["dv.back"]}
    </Link>
  );
  const title = (
    <h1 id="dv-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
      {fillCopy(copy["dv.ev.title"], { item: itemLabel(deliverable) })}
    </h1>
  );

  switch (evidence.state) {
    case "window_open":
      return (
        <div className="flex flex-col items-start gap-4">
          {back}
          {title}
          <p className="max-w-prose text-body-lg text-ink-soft">
            {evidence.windowEndsOn ? fillCopy(copy["dv.ev.window_open"], { date: formatDay(evidence.windowEndsOn) }) : null}
          </p>
        </div>
      );
    case "api_verified": {
      // "Live on YouTube" needs a YouTube post with a live verdict. Any other post, or a YouTube post with no
      // verdict, is reported by the creator. No view count is shown here: none is ever read from a platform.
      const post = deliverable.posts[0];
      const live = post?.platform === "youtube" && post.liveCheck?.status === "live" ? post.liveCheck : null;
      return (
        <div className="flex flex-col items-start gap-4">
          {back}
          {title}
          {live ? <EvidenceLabel kind="live" checkedOn={live.checkedOn} /> : <EvidenceLabel kind="reported" />}
          <p className="max-w-prose text-body text-ink-soft">{live ? copy["dv.ev.api_live"] : copy["dv.ev.api_unchecked"]}</p>
        </div>
      );
    }
    case "api_retrying":
      return (
        <div className="flex flex-col items-start gap-4">
          {back}
          {title}
          <InlineNotice tone="info">{fillCopy(copy["dv.ev.api_retrying"], { hours: DELIVERABLE_LIMITS.API_RETRY_HOURS })}</InlineNotice>
        </div>
      );
    case "creator_submitted":
      return (
        <div className="flex flex-col items-start gap-4">
          {back}
          {title}
          <ViewsLine views={evidence.views} />
          <EvidenceLabel kind="reported" />
          <p className="max-w-prose text-body text-ink-soft">
            {fillCopy(copy["dv.ev.creator_submitted"], { startup: startupName, days: DELIVERABLE_LIMITS.FOUNDER_DECISION_DAYS })}
          </p>
          {evidence.fileCount ? (
            <p className="text-caption text-ink-muted">
              {fillCopy(copy["dv.ev.files.count"], { n: evidence.fileCount, max: DELIVERABLE_LIMITS.MAX_FILES })}
            </p>
          ) : null}
          <Link href={deliverablesHref(dealId)} className={buttonStyles({ variant: "secondary" })}>
            {copy["dv.back"]}
          </Link>
        </div>
      );
    case "creator_may_add":
    case "needs_creator_numbers":
    case "private_video": {
      const intro =
        evidence.state === "creator_may_add"
          ? copy["dv.ev.creator_may_add"]
          : evidence.state === "private_video"
            ? copy["dv.ev.private_video"]
            : fillCopy(copy["dv.ev.needs_creator_numbers"], { platform, max: DELIVERABLE_LIMITS.MAX_FILES });
      return (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col items-start gap-2">
            {back}
            {title}
            <p className="max-w-prose text-body-lg text-ink-soft">{intro}</p>
          </div>
          <InlineNotice tone="info">{copy["dv.mock.notice"]}</InlineNotice>
          <EvidenceForm dealId={dealId} startupName={startupName} deliverable={deliverable} />
        </div>
      );
    }
  }
}
