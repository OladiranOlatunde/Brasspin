import Link from "next/link";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatDay } from "@/components/offers/format-day";
import { buttonStyles } from "@/components/ui/button-styles";
import { DeliverableDetails } from "./deliverable-details";
import { itemLabel, platformLabel, stateLabel } from "./deliverable-labels";
import { canAddCrossPost } from "./deliverable-rules";
import { autoApproveOn, deliverableHref, deliverablesHref, evidenceHref } from "./deliverable-tasks";
import type { Deliverable } from "./deliverable-types";

type DeliverableStatusProps = { dealId: string; startupName: string; deliverable: Deliverable };

// The screen for a deliverable that waits on the founder or is finished: where it stands, what was sent, and
// (after a post) the way to add the same deliverable on another platform or to see its numbers.
export function DeliverableStatus({ dealId, startupName, deliverable }: DeliverableStatusProps) {
  const posted = deliverable.posts[0];
  const approveOn = posted ? autoApproveOn(posted.postedOn) : null;
  let line: string | null = null;
  switch (deliverable.state) {
    case "draft_submitted":
      line = fillCopy(copy["dv.wait.draft"], { startup: startupName });
      break;
    case "posted":
      line = approveOn ? fillCopy(copy["dv.wait.post"], { startup: startupName, date: formatDay(approveOn) }) : null;
      break;
    case "approved":
      line = copy["dv.done.approved"];
      break;
    case "rejected":
      line = copy["dv.done.rejected"];
      break;
    case "lapsed":
      line = copy["dv.done.lapsed"];
      break;
    default:
      line = null;
  }
  const measuring = deliverable.evidence?.state === "window_open" && deliverable.evidence.windowEndsOn;

  return (
    <div className="flex flex-col items-start gap-6">
      <Link href={deliverablesHref(dealId)} className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">
        {copy["dv.back"]}
      </Link>
      <header className="flex flex-col gap-2">
        <h1 id="dv-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
          {itemLabel(deliverable)}
        </h1>
        <p className="text-label text-ink">{stateLabel(deliverable.state)}</p>
        {line ? <p className="max-w-prose text-body-lg text-ink-soft">{line}</p> : null}
        {measuring ? (
          <p className="text-caption text-ink-muted">{fillCopy(copy["dv.measuring"], { date: formatDay(measuring) })}</p>
        ) : null}
      </header>

      {deliverable.draftLink ? (
        <p className="flex flex-col gap-1 text-body text-ink">
          <span className="text-label text-ink-muted">{copy["dv.draft.link"]}</span>
          <span className="break-all">{deliverable.draftLink}</span>
        </p>
      ) : null}

      {deliverable.posts.length > 0 ? (
        <section aria-labelledby="dv-posts" className="flex w-full flex-col gap-2">
          <h2 id="dv-posts" className="text-label text-ink-muted">
            {copy["dv.posts.title"]}
          </h2>
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
            {deliverable.posts.map((post) => (
              <li key={post.url} className="flex flex-col gap-1 px-4 py-3">
                <span className="break-all text-body text-ink">{post.url}</span>
                <span className="text-caption text-ink-muted">
                  {fillCopy(copy["dv.posts.line"], { platform: platformLabel(post.platform), date: formatDay(post.postedOn) })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        {canAddCrossPost(deliverable) ? (
          <Link href={`${deliverableHref(dealId, deliverable.n)}?post=cross`} className={buttonStyles({ variant: "secondary" })}>
            {copy["dv.post.cross"]}
          </Link>
        ) : null}
        {deliverable.evidence ? (
          <Link href={evidenceHref(dealId, deliverable.n)} className={buttonStyles({ variant: "secondary" })}>
            {fillCopy(copy["dv.ev.title"], { item: itemLabel(deliverable) })}
          </Link>
        ) : null}
      </div>

      <section aria-label={copy["dv.details"]} className="w-full rounded-xl border border-line bg-surface p-4">
        <DeliverableDetails deliverable={deliverable} />
      </section>
    </div>
  );
}
