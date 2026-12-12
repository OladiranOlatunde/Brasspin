"use client";

import { useState } from "react";
import { createResultsClient, type ResultsClient } from "./results-api";
import { ResultsView } from "./results-view";
import { useLoaded } from "./use-loaded";

// /founder/results/[offerId]: reads the proposed results route and hands the answer to ResultsView. Until Backend ships
// the route, the read fails and the screen shows its error state; nothing is invented in its place.
export function ResultsLive({ offerId, client }: { offerId: string; client?: ResultsClient }) {
  const [api] = useState(() => client ?? createResultsClient(offerId));
  const { remote, retry } = useLoaded(api.load);
  const view = remote.state === "ready" ? ({ state: "ready", results: remote.value } as const) : remote;
  return <ResultsView view={view} actions={{ markWinner: api.markWinner, retry }} />;
}
