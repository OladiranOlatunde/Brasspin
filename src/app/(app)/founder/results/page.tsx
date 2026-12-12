import type { Metadata } from "next";
import Link from "next/link";
import { RESULTS_COPY as copy } from "@/components/copy/results";
import { SHELL_COPY as shell } from "@/components/copy/shell";
import { EmptyState } from "@/components/kit/empty-state";
import { buttonStyles } from "@/components/ui/button-styles";

export const metadata: Metadata = { title: shell["nav.founder.results"] };

// Results belong to an offer: /founder/results/[offerId]. This page points there.
export default function FounderResultsPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <EmptyState
        headingLevel="h1"
        title={copy["res.index.title"]}
        body={copy["res.index.body"]}
        action={<Link href="/founder/offers" className={buttonStyles()}>{copy["res.index.action"]}</Link>}
      />
    </div>
  );
}
