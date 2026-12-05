import type { Metadata } from "next";
import { DASHBOARD_COPY as dashCopy } from "@/components/copy/dashboard";
import { SHELL_COPY as shellCopy } from "@/components/copy/shell";
import { DealList } from "@/components/dashboard/deal-list";
import { founderSample } from "@/components/dashboard/founder/founder-sample";
import { parseScenario, SAMPLE_TODAY } from "@/components/dashboard/sample";
import { sortRows } from "@/components/dashboard/sort-rows";
import { InlineNotice } from "@/components/kit/inline-notice";
import { OfflineBanner } from "@/components/kit/offline-banner";
import { FirstRunPage } from "@/components/shell/first-run-page";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: shellCopy["nav.founder.deals"] };

type FounderDealsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Applications and deals, what waits on the founder first. Reads sample data; `?sample=` picks the situation.
export default async function FounderDealsPage({ searchParams }: FounderDealsPageProps) {
  const scenario = parseScenario((await searchParams).sample);
  if (scenario === "error") throw new Error("Sample error: the deals could not be loaded.");

  const { rows } = founderSample(scenario);
  if (rows.length === 0) {
    return (
      <FirstRunPage
        title={shellCopy["nav.founder.deals"]}
        empty={{ title: shellCopy["empty.founder.deals.title"], body: shellCopy["empty.founder.deals.body"] }}
      />
    );
  }

  return (
    <>
      <PageHeader title={shellCopy["nav.founder.deals"]} />
      <div className="flex flex-col gap-6">
        <InlineNotice tone="info">{dashCopy["dash.mock.notice"]}</InlineNotice>
        <OfflineBanner />
        <DealList rows={sortRows("founder", rows)} role="founder" todayIso={SAMPLE_TODAY} />
      </div>
    </>
  );
}
