import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPublicReceipt } from "@/components/receipts/load-receipt";
import { ReceiptScreenClient } from "@/components/receipts/receipt-screen";

type Props = { params: Promise<{ id: string }> };

// One read serves the metadata and the page.
const load = cache(loadPublicReceipt);

export const dynamic = "force-dynamic";

// A public receipt is indexed only when the creator ticked "allow search engines" (PRD US-12). Every other answer,
// including not found, withdrawn and errors, is never indexed.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const screen = await load((await params).id);
  const indexable = screen.state === "public" && screen.data.allow_search_engines;
  return { title: "Receipt", robots: { index: indexable, follow: indexable } };
}

export default async function PublicReceiptPage({ params }: Props) {
  const { id } = await params;
  const screen = await load(id);
  // An unknown id and a receipt that is not public are one answer: the same 404 page.
  if (screen.state === "not_found") notFound();
  return <ReceiptScreenClient screen={screen} returnPath={`/r/${encodeURIComponent(id)}`} dealsHref="/" />;
}
