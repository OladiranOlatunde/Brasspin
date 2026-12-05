import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findMockWrapper } from "@/components/wrapper/mock-wrapper";
import { wrapperMetadata } from "@/components/wrapper/wrapper-metadata";
import { WrapperView } from "@/components/wrapper/wrapper-view";

type PreviewPageProps = {
  params: Promise<{ state: string }>;
};

// A review aid: the link page in each state, on sample data. It does not exist in production. The public page is
// /try/[code]/link; Backend's /try/[code] route handler sends wrapper-mode links there.
function previewData(state: string) {
  if (process.env.NODE_ENV === "production") return null;
  return findMockWrapper(state);
}

export async function generateMetadata({ params }: PreviewPageProps): Promise<Metadata> {
  const data = previewData((await params).state);
  return data ? wrapperMetadata(data) : { robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function WrapperPreviewPage({ params }: PreviewPageProps) {
  const data = previewData((await params).state);
  if (!data) notFound();
  return <WrapperView data={data} />;
}
