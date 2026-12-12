import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IngestPreview } from "@/components/measurement/ingest-preview";
import { findMockIngest } from "@/components/measurement/mock-ingest";

type PreviewPageProps = { params: Promise<{ state: string }> };

export const metadata: Metadata = { title: "Measurement preview", robots: { index: false, follow: false } };

// A review aid: the measurement screen in each state, on sample data. It does not exist in production.
export default async function MeasurementPreviewPage({ params }: PreviewPageProps) {
  if (process.env.NODE_ENV === "production") notFound();
  const view = findMockIngest((await params).state);
  if (!view) notFound();
  return (
    <main id="main" className="mx-auto w-full max-w-form px-4 py-6">
      <IngestPreview view={view} />
    </main>
  );
}
