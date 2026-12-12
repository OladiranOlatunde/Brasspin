"use client";

import { useState } from "react";
import { INGEST_COPY as copy } from "@/components/copy/ingest";
import { InlineNotice } from "@/components/kit/inline-notice";
import { sampleIngestActions } from "./mock-ingest";
import { IngestView, type IngestViewState } from "./ingest-view";

export function IngestPreview({ view }: { view: IngestViewState }) {
  const [actions] = useState(sampleIngestActions);
  return (
    <div className="flex flex-col gap-4">
      <InlineNotice tone="info">{copy["ms.sample"]}</InlineNotice>
      <IngestView view={view} actions={actions} />
    </div>
  );
}
