import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { Card } from "@/components/kit/card";
import { loadOffer } from "@/components/offers/load-offer";
import { OfferDetail } from "@/components/offers/offer-detail";
import { buttonStyles } from "@/components/ui/button-styles";
import { isFeatureEnabled } from "@/config/feature-flags";

type OfferPageProps = { params: Promise<{ slug: string }> };

// BOARD_ENABLED is read per request, and so is the offer.
export const dynamic = "force-dynamic";

// The robots tag comes from the same server read as the page, so an ended offer is "noindex" in the first response.
export async function generateMetadata({ params }: OfferPageProps): Promise<Metadata> {
  if (!isFeatureEnabled("board")) return {};
  const { slug } = await params;
  const read = await loadOffer(slug);
  if (read.state === "missing") return { robots: { index: false } };
  if (read.state === "error") return { robots: { index: false } };
  return {
    title: read.offer.startupName,
    ...(read.offer.status === "ended" ? { robots: { index: false } } : {}),
  };
}

export default async function OfferPage({ params }: OfferPageProps) {
  if (!isFeatureEnabled("board")) notFound();
  const { slug } = await params;
  const read = await loadOffer(slug);
  if (read.state === "missing") notFound();
  return (
    <>
      <Link href="/offers" className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">
        {copy["of.back"]}
      </Link>
      {read.state === "error" ? (
        <section>
          <h1 className="text-title-1 font-semibold text-ink">{copy["of.api.error.title"]}</h1>
          <Card
            state={{
              status: "error",
              message: copy["of.api.error"],
              action: (
                <Link href={`/offers/${encodeURIComponent(slug)}`} className={buttonStyles({ variant: "secondary" })}>
                  {copy["of.api.retry"]}
                </Link>
              ),
            }}
          />
        </section>
      ) : (
        <OfferDetail
          offer={read.offer}
          action={
            read.offer.status === "live" ? (
              <div className="pb-safe sticky bottom-0 z-10 border-t border-line bg-paper py-3">
                <Link href={`/offers/${read.offer.slug}/apply`} className={buttonStyles({ className: "w-full sm:w-auto" })}>
                  {copy["of.apply"]}
                </Link>
              </div>
            ) : undefined
          }
        />
      )}
    </>
  );
}
