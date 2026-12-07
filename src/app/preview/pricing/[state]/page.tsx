import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findMockPricing } from "@/components/pricing/mock-pricing";
import { PricingPreview } from "@/components/pricing/pricing-preview";

type PreviewPageProps = { params: Promise<{ state: string }> };

export const metadata: Metadata = { title: "Pricing preview", robots: { index: false, follow: false } };

// A review aid: /pricing in each state, on sample data. It does not exist in production.
export default async function PricingPreviewPage({ params }: PreviewPageProps) {
  if (process.env.NODE_ENV === "production") notFound();
  const view = findMockPricing((await params).state);
  if (!view) notFound();
  return (
    <main id="main" className="mx-auto w-full max-w-marketing px-4 py-12 md:px-6 lg:px-8">
      <PricingPreview view={view} />
    </main>
  );
}
