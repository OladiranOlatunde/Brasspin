import type { Metadata } from "next";
import Link from "next/link";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { SHELL_COPY } from "@/components/copy/shell";
import { Card } from "@/components/kit/card";
import { InlineNotice } from "@/components/kit/inline-notice";
import { BoardHero } from "@/components/offers/board-hero";
import { FilterBar } from "@/components/offers/filter-bar";
import { MOCK_OFFERS } from "@/components/offers/mock-offers";
import { OfferCard } from "@/components/offers/offer-card";
import { formatsOf, listBoard, parseFilters, payRange } from "@/components/offers/offer-filters";
import { buttonStyles } from "@/components/ui/button-styles";
import { isFeatureEnabled } from "@/config/feature-flags";
import { notFound } from "next/navigation";

// BOARD_ENABLED is read per request: with the board off this page is a 404, not a built page.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: SHELL_COPY["nav.creator.browse"] };

type OffersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// S-03. Reads sample offers until the /api/v1 read endpoints exist. Filters are the URL, so the page is
// server-rendered per query rather than FES-001's ISR plus client filtering (nuqs is not installed).
export default async function OffersPage({ searchParams }: OffersPageProps) {
  if (!isFeatureEnabled("board")) notFound();
  const params = await searchParams;
  const filters = parseFilters(params, formatsOf(MOCK_OFFERS));
  const list = listBoard(MOCK_OFFERS, filters);
  const hasLiveOffers = MOCK_OFFERS.some(({ offer }) => offer.status === "live");

  return (
    <>
      <BoardHero range={payRange(MOCK_OFFERS)} />
      <InlineNotice tone="info">{copy["board.mock.notice"]}</InlineNotice>
      <FilterBar filters={filters} formats={formatsOf(MOCK_OFFERS)} />
      <section aria-labelledby="board-results">
        <h2 id="board-results" className="sr-only">
          {copy["board.results"]}
        </h2>
        {list.length === 0 ? (
          <Card
            emptyHeadingLevel="h3"
            state={
              hasLiveOffers
                ? {
                    status: "empty",
                    title: copy["board.empty.filtered.title"],
                    body: copy["board.empty.filtered.body"],
                    action: (
                      <Link href="/offers" className={buttonStyles()}>
                        {copy["board.empty.filtered.action"]}
                      </Link>
                    ),
                  }
                : { status: "empty", title: copy["board.empty.first.title"], body: copy["board.empty.first.body"] }
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {list.map(({ offer }) => (
              <li key={offer.slug} className="flex">
                <OfferCard offer={offer} href={`/offers/${offer.slug}`} className="w-full" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
