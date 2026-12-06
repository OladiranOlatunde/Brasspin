import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CreatorKitView } from "@/components/creator-kit/creator-kit-view";
import { findMockOffer } from "@/components/offers/mock-offers";

export const metadata: Metadata = { title: "Creator Kit" };

export default async function CreatorDealPage({ params }: { params: Promise<{ dealId: string }> }) {
  const { dealId } = await params;
  if (dealId !== "d3") notFound();
  const sample = findMockOffer("pocketbook-cli-review");
  if (!sample) notFound();
  return <CreatorKitView offer={sample.offer} />;
}
