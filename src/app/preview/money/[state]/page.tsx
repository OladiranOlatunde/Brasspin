import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findMockMoney } from "@/components/money/mock-handshake";
import { MoneyPreview } from "@/components/money/money-preview";

type PreviewPageProps = { params: Promise<{ state: string }> };

export const metadata: Metadata = { title: "Statement preview", robots: { index: false, follow: false }, referrer: "no-referrer" };

// A review aid: the statement, payment and dispute screens in each state, on sample data. It does not exist in production.
export default async function MoneyPreviewPage({ params }: PreviewPageProps) {
  if (process.env.NODE_ENV === "production") notFound();
  const mock = findMockMoney((await params).state);
  if (!mock) notFound();
  return (
    <main id="main" className="mx-auto w-full max-w-list px-4 py-6">
      <MoneyPreview mock={mock} />
    </main>
  );
}
