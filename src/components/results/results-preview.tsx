"use client";

import { InlineNotice } from "@/components/kit/inline-notice";
import { RESULTS_COPY as copy } from "@/components/copy/results";
import { sampleResultsActions } from "./mock-results";
import { ResultsView, type ResultsViewState } from "./results-view";

export function ResultsPreview({ view }: { view: ResultsViewState }) {
  return (
    <div className="flex flex-col gap-4">
      <InlineNotice tone="info">{copy["res.sample"]}</InlineNotice>
      <ResultsView view={view} actions={sampleResultsActions} startupName="Northwind Notes" />
    </div>
  );
}
