import type { Metadata } from "next";
import { SHELL_COPY } from "@/components/copy/shell";
import { OfferBoard } from "@/components/offers/offer-board";
import { isFeatureEnabled } from "@/config/feature-flags";
import { notFound } from "next/navigation";

// BOARD_ENABLED is read per request: with the board off this page is a 404, not a built page.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: SHELL_COPY["nav.creator.browse"] };

type OffersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OffersPage({ searchParams }: OffersPageProps) {
  if (!isFeatureEnabled("board")) notFound();
  return <OfferBoard params={await searchParams} />;
}
