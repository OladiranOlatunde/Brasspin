import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { ResultsScreen } from "@/components/results/results-screen";

export const metadata: Metadata = { title: copy["nav.founder.results"] };

export default function FounderResultsPage() {
  return <ResultsScreen />;
}
