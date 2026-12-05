import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { EvidencePanel } from "@/components/deliverables/evidence-panel";
import { findMockDeliverable } from "@/components/deliverables/mock-deliverables";

export const metadata: Metadata = { title: copy["dv.title"], robots: { index: false } };

type EvidencePageProps = {
  params: Promise<{ dealId: string; n: string }>;
};

// US-09: the numbers for one posted deliverable, in whatever state they are. Reads sample data.
export default async function EvidencePage({ params }: EvidencePageProps) {
  const { dealId, n } = await params;
  const found = findMockDeliverable(dealId, n);
  if (!found?.deliverable.evidence) notFound();
  return (
    <div className="mx-auto w-full max-w-form py-6">
      <EvidencePanel dealId={found.deal.dealId} startupName={found.deal.startupName} deliverable={found.deliverable} />
    </div>
  );
}
