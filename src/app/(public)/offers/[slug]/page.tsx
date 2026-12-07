import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { findMockOffer, MOCK_OFFERS } from "@/components/offers/mock-offers";
import { OfferCard } from "@/components/offers/offer-card";
import { OfferDetail } from "@/components/offers/offer-detail";
import { listBoard, NO_FILTERS } from "@/components/offers/offer-filters";
import { buttonStyles } from "@/components/ui/button-styles";
import { isFeatureEnabled } from "@/config/feature-flags";

type OfferPageProps = {
  params: Promise<{ slug: string }>;
};

// BOARD_ENABLED is read per request.
export const dynamic = "force-dynamic";

const SIMILAR_LIMIT = 3;

export async function generateMetadata({ params }: OfferPageProps): Promise<Metadata> {
  if (!isFeatureEnabled("board")) return {};
  const { slug } = await params;
  const item = findMockOffer(slug);
  if (!item) return {};
  return {
    title: item.offer.startupName,
    description: item.offer.pitch || undefined,
    // An ended offer loads but is not indexed (PRD US-03).
    robots: item.offer.status === "ended" ? { index: false } : undefined,
  };
}

// S-04. Reads a sample offer until the /api/v1 read endpoints exist.
export default async function OfferPage({ params }: OfferPageProps) {
  if (!isFeatureEnabled("board")) notFound();
  const { slug } = await params;
  const item = findMockOffer(slug);
  if (!item) notFound();
  const { offer } = item;
  const similar =
    offer.status === "live"
      ? []
      : listBoard(MOCK_OFFERS, NO_FILTERS)
          .filter((other) => other.offer.status === "live" && other.offer.slug !== offer.slug)
          .slice(0, SIMILAR_LIMIT);

  return (
    <>
      <Link href="/offers" className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">
        {copy["of.back"]}
      </Link>
      <OfferDetail
        offer={offer}
        action={
          offer.status === "live" ? (
            <div className="pb-safe sticky bottom-0 z-10 border-t border-line bg-paper py-3">
              <Link href={`/offers/${offer.slug}/apply`} className={buttonStyles({ className: "w-full sm:w-auto" })}>
                {copy["of.apply"]}
              </Link>
            </div>
          ) : undefined
        }
      />
      {similar.length > 0 ? (
        <section aria-labelledby="similar-offers" className="flex flex-col gap-4">
          <h2 id="similar-offers" className="text-title-2 font-semibold text-ink">
            {copy["of.similar"]}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {similar.map(({ offer: other }) => (
              <li key={other.slug} className="flex">
                <OfferCard offer={other} href={`/offers/${other.slug}`} className="w-full" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
