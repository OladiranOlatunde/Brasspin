import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReceiptView } from "@/components/receipts/receipt-view";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: "Receipt", robots: { index: false, follow: false } };

export default async function PublicReceiptPage({ params: routeParams, searchParams }: Props) {
  const [{ id }, params] = await Promise.all([routeParams, searchParams]);
  if (id !== "sample-receipt") notFound();
  const published = params.sample === "public";
  const spendVisible = params.spend === "visible";
  return <ReceiptView role="creator" isPublic published={published} spendVisible={spendVisible} />;
}
