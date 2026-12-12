"use client";

import { useState } from "react";
import { createIngestClient, type IngestClient } from "@/components/results/results-api";
import { useLoaded } from "@/components/results/use-loaded";
import { IngestView } from "./ingest-view";

// /founder/measurement: reads the proposed measurement route and hands the answer to IngestView. Until Backend ships
// the route, the read fails and the screen shows its error state.
export function IngestLive({ client }: { client?: IngestClient }) {
  const [api] = useState(() => client ?? createIngestClient());
  const { remote, retry } = useLoaded(api.load);
  const view = remote.state === "ready" ? ({ state: "ready", status: remote.value } as const) : remote;
  return <IngestView view={view} actions={{ check: api.check, retry }} />;
}
