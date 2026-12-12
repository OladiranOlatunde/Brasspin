import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatDay } from "@/components/offers/format-day";
import { itemLabel, stateLabel } from "@/components/deliverables/deliverable-labels";
import { FounderPostList } from "@/components/deliverables/founder-post-list";
import { findMockDeliverable } from "@/components/deliverables/mock-deliverables";
import { PageHeader } from "@/components/shell/page-header";
import { buttonStyles } from "@/components/ui/button-styles";

export const metadata: Metadata = { title: copy["dv.title"], robots: { index: false } };

type FounderDeliverablePageProps = { params: Promise<{ dealId: string; n: string }> };

// Founder view of one deliverable: where it stands and every post the creator logged, each with the live-check
// verdict and date (YouTube only) or "Reported by creator". Read-only; sample data until the deal API exists.
export default async function FounderDeliverablePage({ params }: FounderDeliverablePageProps) {
  const { dealId, n } = await params;
  const found = findMockDeliverable(dealId, n);
  if (!found) notFound();
  const { deliverable } = found;
  const reviewable = deliverable.evidence?.state === "creator_submitted";
  return (
    <>
      <PageHeader title={itemLabel(deliverable)} />
      <div className="mx-auto flex w-full max-w-form flex-col gap-6 py-2">
        <Link href="/founder/deals" className="inline-flex min-h-11 items-center self-start text-label text-brand underline underline-offset-2">
          {copy["dv.founder.back"]}
        </Link>
        <p className="text-body text-ink-soft">
          {stateLabel(deliverable.state)} · {fillCopy(copy["dv.founder.due"], { date: formatDay(deliverable.dueOn) })}
        </p>
        <section aria-labelledby="dv-founder-posts" className="flex flex-col gap-3">
          <h2 id="dv-founder-posts" className="text-title-2 font-semibold text-ink">
            {copy["dv.founder.posts.title"]}
          </h2>
          <FounderPostList posts={deliverable.posts} />
        </section>
        {reviewable ? (
          <Link href={`/founder/deals/${dealId}/deliverables/${deliverable.n}/review`} className={buttonStyles({ className: "self-start" })}>
            {copy["dv.founder.review"]}
          </Link>
        ) : null}
      </div>
    </>
  );
}
