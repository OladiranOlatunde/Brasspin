import type { Metadata } from "next";
import { SHELL_COPY } from "@/components/copy/shell";
import { OfferBoard } from "@/components/offers/offer-board";

export const metadata: Metadata = { title: SHELL_COPY["nav.creator.browse"] };

type OffersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OffersPage({ searchParams }: OffersPageProps) {
  return <OfferBoard params={await searchParams} />;
}
