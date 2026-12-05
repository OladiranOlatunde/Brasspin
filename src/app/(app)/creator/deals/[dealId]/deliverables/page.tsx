import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DASHBOARD_COPY as dashCopy } from "@/components/copy/dashboard";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { splitTasks } from "@/components/dashboard/next-task";
import { NextThingCard } from "@/components/dashboard/next-thing-card";
import { SAMPLE_TODAY } from "@/components/dashboard/sample";
import { TaskList } from "@/components/dashboard/task-list";
import { DeliverableList } from "@/components/deliverables/deliverable-list";
import { deliverablesHref, deliverableTasks } from "@/components/deliverables/deliverable-tasks";
import { findMockDeal } from "@/components/deliverables/mock-deliverables";
import { InlineNotice } from "@/components/kit/inline-notice";
import { OfflineBanner } from "@/components/kit/offline-banner";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: copy["dv.title"], robots: { index: false } };

type DeliverablesPageProps = {
  params: Promise<{ dealId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// The deal's deliverables for the creator (PRD US-06): the next thing first, then every deliverable. Reads sample data.
// `?sample=error` shows the segment's error screen.
export default async function DeliverablesPage({ params, searchParams }: DeliverablesPageProps) {
  const { dealId } = await params;
  const deal = findMockDeal(dealId);
  if (!deal) notFound();
  if ((await searchParams).sample === "error") throw new Error("Sample error: the deliverables could not be loaded.");

  const { next, others, hidden } = splitTasks(deliverableTasks(deal), SAMPLE_TODAY);
  return (
    <>
      <PageHeader title={copy["dv.title"]} />
      <div className="flex flex-col gap-6">
        <p className="text-body text-ink-soft">{deal.offerTitle}</p>
        <InlineNotice tone="info">{dashCopy["dash.mock.notice"]}</InlineNotice>
        <OfflineBanner />
        <NextThingCard
          task={next}
          todayIso={SAMPLE_TODAY}
          quiet={{ body: fillCopy(copy["dv.quiet.body"], { startup: deal.startupName }) }}
        />
        <TaskList tasks={others} hidden={hidden} allHref={deliverablesHref(deal.dealId)} todayIso={SAMPLE_TODAY} />
        <DeliverableList deal={deal} todayIso={SAMPLE_TODAY} />
      </div>
    </>
  );
}
