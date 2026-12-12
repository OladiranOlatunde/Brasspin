import type { Metadata } from "next";
import { loadPrivateReceipt } from "@/components/receipts/load-receipt";
import { ReceiptScreenClient } from "@/components/receipts/receipt-screen";

export const metadata: Metadata = { title: "Receipt", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CreatorReceiptPage({ params }: { params: Promise<{ dealId: string }> }) {
  const { dealId } = await params;
  return <ReceiptScreenClient screen={await loadPrivateReceipt(dealId)} returnPath={`/creator/deals/${encodeURIComponent(dealId)}/receipt`} dealsHref="/creator/deals" />;
}
