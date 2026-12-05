import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { DeliverableStatus } from "@/components/deliverables/deliverable-status";
import { canAddCrossPost, nextStep } from "@/components/deliverables/deliverable-rules";
import { DraftForm } from "@/components/deliverables/draft-form";
import { findMockDeliverable } from "@/components/deliverables/mock-deliverables";
import { PostForm } from "@/components/deliverables/post-form";

export const metadata: Metadata = { title: copy["dv.title"], robots: { index: false } };

type DeliverablePageProps = {
  params: Promise<{ dealId: string; n: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// One deliverable: the form for what the creator owes next, or where it stands when it waits on the founder or is
// finished. `?post=cross` adds the same deliverable on another platform. Reads sample data.
export default async function DeliverablePage({ params, searchParams }: DeliverablePageProps) {
  const { dealId, n } = await params;
  const found = findMockDeliverable(dealId, n);
  if (!found) notFound();
  const { deal, deliverable } = found;
  const step = nextStep(deliverable);
  const cross = (await searchParams).post === "cross" && canAddCrossPost(deliverable);

  const props = { dealId: deal.dealId, startupName: deal.startupName, deliverable };
  return (
    <div className="mx-auto w-full max-w-form py-6">
      {cross ? (
        <PostForm {...props} mode="cross" />
      ) : step === "submit_draft" ? (
        <DraftForm {...props} />
      ) : step === "log_post" ? (
        <PostForm {...props} mode="post" />
      ) : step === "resubmit_post" ? (
        <PostForm {...props} mode="resubmit" />
      ) : (
        <DeliverableStatus {...props} />
      )}
    </div>
  );
}
