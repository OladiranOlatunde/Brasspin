import type { Metadata } from "next";
import Link from "next/link";
import { DASHBOARD_COPY as dashCopy } from "@/components/copy/dashboard";
import { FOUNDER_COPY as copy } from "@/components/copy/founder-dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { SHELL_COPY as shellCopy } from "@/components/copy/shell";
import { InlineNotice } from "@/components/kit/inline-notice";
import { OfflineBanner } from "@/components/kit/offline-banner";
import { NextThingCard } from "@/components/dashboard/next-thing-card";
import { splitTasks } from "@/components/dashboard/next-task";
import { parseScenario, SAMPLE_TODAY } from "@/components/dashboard/sample";
import { TaskList } from "@/components/dashboard/task-list";
import { FounderOfferList } from "@/components/dashboard/founder/founder-offer-list";
import { founderSample } from "@/components/dashboard/founder/founder-sample";
import { founderTasks } from "@/components/dashboard/founder/founder-tasks";
import { FirstRunPage } from "@/components/shell/first-run-page";
import { PageHeader } from "@/components/shell/page-header";
import { buttonStyles } from "@/components/ui/button-styles";

export const metadata: Metadata = { title: shellCopy["nav.founder.offers"] };

type FounderOffersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Founder dashboard: the "next thing that needs you" card, a quiet task list, then the founder's offers.
// Reads sample data; `?sample=` picks the situation (see components/dashboard/sample.ts).
export default async function FounderOffersPage({ searchParams }: FounderOffersPageProps) {
  const scenario = parseScenario((await searchParams).sample);
  // The error screen is the segment's error.tsx.
  if (scenario === "error") throw new Error("Sample error: the offers could not be loaded.");

  const data = founderSample(scenario);
  if (data.offers.length === 0) {
    return (
      <FirstRunPage
        title={shellCopy["nav.founder.offers"]}
        empty={{ title: shellCopy["empty.founder.offers.title"], body: shellCopy["empty.founder.offers.body"] }}
        action={{ href: "/founder/offers/new", label: shellCopy["empty.founder.offers.action"] }}
      />
    );
  }

  const { next, others, hidden } = splitTasks(founderTasks(data), SAMPLE_TODAY);
  const liveSpots = data.offers.filter((o) => o.status === "live").reduce((sum, o) => sum + o.slotsLeft, 0);
  const postLink = (
    <Link href="/founder/offers/new" className={buttonStyles({ variant: "secondary" })}>
      {copy["fd.post"]}
    </Link>
  );

  return (
    <>
      <PageHeader title={shellCopy["nav.founder.offers"]} action={postLink} />
      <div className="flex flex-col gap-6">
        <InlineNotice tone="info">{dashCopy["dash.mock.notice"]}</InlineNotice>
        <OfflineBanner />
        <NextThingCard
          task={next}
          todayIso={SAMPLE_TODAY}
          quiet={{
            body: liveSpots > 0 ? fillCopy(copy["fd.quiet.spots"], { n: liveSpots }) : copy["fd.quiet.none"],
          }}
        />
        <TaskList tasks={others} hidden={hidden} allHref="/founder/deals" todayIso={SAMPLE_TODAY} />
        <section aria-labelledby="my-offers" className="flex flex-col gap-3">
          <h2 id="my-offers" className="text-title-3 font-semibold text-ink">
            {copy["fd.offers.title"]}
          </h2>
          <FounderOfferList offers={data.offers} />
        </section>
      </div>
    </>
  );
}
