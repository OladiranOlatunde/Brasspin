import type { Metadata } from "next";
import Link from "next/link";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { OfferDetailApi } from "@/components/offers/offer-detail-api";
import { findMockOffer } from "@/components/offers/mock-offers";

type OfferPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: OfferPageProps): Promise<Metadata> {
  const { slug } = await params;
  const sample = findMockOffer(slug);
  if (!sample) return {};
  return {
    title: sample.offer.startupName,
    ...(sample.offer.status === "ended" ? { robots: { index: false } } : {}),
  };
}

export default async function OfferPage({ params }: OfferPageProps) {
  const { slug } = await params;
  return <>
    <Link href="/offers" className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">{copy["of.back"]}</Link>
    <OfferDetailApi slug={slug} />
  </>;
}
