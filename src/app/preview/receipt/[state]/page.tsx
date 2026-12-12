import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findMockReceipt } from "@/components/receipts/mock-receipts";
import { ReceiptPreview } from "@/components/receipts/receipt-preview";

type PreviewPageProps = { params: Promise<{ state: string }> };

export const metadata: Metadata = { title: "Receipt preview", robots: { index: false, follow: false } };

// A review aid: the receipt screens in each state, on sample data. It does not exist in production.
export default async function ReceiptPreviewPage({ params }: PreviewPageProps) {
  if (process.env.NODE_ENV === "production") notFound();
  const screen = findMockReceipt((await params).state);
  if (!screen) notFound();
  return (
    <main id="main" className="mx-auto w-full max-w-list px-4 py-6">
      <ReceiptPreview screen={screen} />
    </main>
  );
}
