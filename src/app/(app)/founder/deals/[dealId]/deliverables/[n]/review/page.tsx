import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { SAMPLE_TODAY } from "@/components/dashboard/sample";
import { FounderEvidenceReview } from "@/components/deliverables/founder-evidence-review";
import { findMockDeliverable } from "@/components/deliverables/mock-deliverables";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: copy["dv.review.title"], robots: { index: false } };

type ReviewPageProps = { params: Promise<{ dealId: string; n: string }> };

// Founder half of US-09: review creator-reported metrics against the 3-day decision window.
// Uses the sample evidence until the deal and review APIs are available.
export default async function FounderEvidenceReviewPage({ params }: ReviewPageProps) {
  const { dealId, n } = await params;
  const found = findMockDeliverable(dealId, n);
  if (!found?.deliverable.evidence || found.deliverable.evidence.state !== "creator_submitted") notFound();
  return (
    <>
      <PageHeader title={copy["dv.review.title"]} />
      <div className="mx-auto w-full max-w-form py-6">
        <FounderEvidenceReview deliverable={found.deliverable} today={SAMPLE_TODAY} />
      </div>
    </>
  );
}
