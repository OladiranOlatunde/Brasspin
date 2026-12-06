import type { Metadata } from "next";
import Link from "next/link";
import { CREATOR_COPY as copy } from "@/components/copy/creator-dashboard";
import { DASHBOARD_COPY as dashCopy } from "@/components/copy/dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { SHELL_COPY as shellCopy } from "@/components/copy/shell";
import { creatorSample } from "@/components/dashboard/creator/creator-sample";
import { creatorTasks, pendingApplications } from "@/components/dashboard/creator/creator-tasks";
import { DealList } from "@/components/dashboard/deal-list";
import { splitTasks } from "@/components/dashboard/next-task";
import { NextThingCard } from "@/components/dashboard/next-thing-card";
import { parseScenario, SAMPLE_TODAY } from "@/components/dashboard/sample";
import { sortRows } from "@/components/dashboard/sort-rows";
import { TaskList } from "@/components/dashboard/task-list";
import { InlineNotice } from "@/components/kit/inline-notice";
import { OfflineBanner } from "@/components/kit/offline-banner";
import { FirstRunPage } from "@/components/shell/first-run-page";
import { PageHeader } from "@/components/shell/page-header";
import { buttonStyles } from "@/components/ui/button-styles";

export const metadata: Metadata = { title: shellCopy["nav.creator.deals"] };

type CreatorDealsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Creator dashboard: the "next thing that needs you" card, a quiet task list, then every application and deal.
// Reads sample data; `?sample=` picks the situation (see components/dashboard/sample.ts).
export default async function CreatorDealsPage({ searchParams }: CreatorDealsPageProps) {
  const scenario = parseScenario((await searchParams).sample);
  // The error screen is the segment's error.tsx.
  if (scenario === "error") throw new Error("Sample error: the deals could not be loaded.");

  const rows = creatorSample(scenario);
  if (rows.length === 0) {
    return (
      <FirstRunPage
        title={shellCopy["nav.creator.deals"]}
        empty={{ title: shellCopy["empty.creator.deals.title"], body: shellCopy["empty.creator.deals.body"] }}
        action={{ href: "/offers", label: shellCopy["empty.creator.deals.action"] }}
      />
    );
  }

  const { next, others, hidden } = splitTasks(creatorTasks(rows), SAMPLE_TODAY);
  const pending = pendingApplications(rows);
  const firstPending = pending[0];
  const quietBody =
    pending.length === 1 && firstPending
      ? fillCopy(copy["cd.quiet.waiting.one"], { startup: firstPending.counterpart })
      : pending.length > 1
        ? fillCopy(copy["cd.quiet.waiting.many"], { n: pending.length })
        : copy["cd.quiet.none"];
  const browse = (
    <Link href="/offers" className={buttonStyles({ variant: "secondary" })}>
      {copy["cd.browse"]}
    </Link>
  );

  return (
    <>
      <PageHeader title={shellCopy["nav.creator.deals"]} action={browse} />
      <div className="flex flex-col gap-6">
        <InlineNotice tone="info">{dashCopy["dash.mock.notice"]}</InlineNotice>
        <div><Link href="/creator/deals/d3" className={buttonStyles({ variant: "secondary" })}>Open sample Creator Kit</Link></div>
        <OfflineBanner />
        <NextThingCard task={next} todayIso={SAMPLE_TODAY} quiet={{ body: quietBody }} />
        <TaskList tasks={others} hidden={hidden} allHref="/creator/deals" todayIso={SAMPLE_TODAY} />
        <DealList rows={sortRows("creator", rows)} role="creator" todayIso={SAMPLE_TODAY} />
      </div>
    </>
  );
}
