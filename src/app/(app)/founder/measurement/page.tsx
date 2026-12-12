import type { Metadata } from "next";
import { INGEST_COPY as copy } from "@/components/copy/ingest";
import { IngestLive } from "@/components/measurement/ingest-live";

export const metadata: Metadata = { title: copy["ms.title"], robots: { index: false, follow: false } };

export default function FounderMeasurementPage() {
  return <IngestLive />;
}
