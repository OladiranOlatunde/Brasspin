import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findMockResults } from "@/components/results/mock-results";
import { ResultsPreview } from "@/components/results/results-preview";

type PreviewPageProps = { params: Promise<{ state: string }> };

export const metadata: Metadata = { title: "Results preview", robots: { index: false, follow: false } };

// A review aid: the results screen in each state, on sample data. It does not exist in production.
export default async function ResultsPreviewPage({ params }: PreviewPageProps) {
  if (process.env.NODE_ENV === "production") notFound();
  const view = findMockResults((await params).state);
  if (!view) notFound();
  return (
    <main id="main" className="mx-auto w-full max-w-marketing px-4 py-6 md:px-6 lg:px-8">
      <ResultsPreview view={view} />
    </main>
  );
}
