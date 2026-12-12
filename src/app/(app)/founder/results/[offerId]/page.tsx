import type { Metadata } from "next";
import { SHELL_COPY as shell } from "@/components/copy/shell";
import { ResultsLive } from "@/components/results/results-live";

export const metadata: Metadata = { title: shell["nav.founder.results"], robots: { index: false, follow: false } };

type ResultsPageProps = { params: Promise<{ offerId: string }> };

export default async function FounderOfferResultsPage({ params }: ResultsPageProps) {
  const { offerId } = await params;
  return <ResultsLive offerId={offerId} />;
}
