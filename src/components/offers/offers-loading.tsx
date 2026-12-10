import { Skeleton } from "@/components/ui/skeleton";
import { OFFERS_COPY as copy } from "@/components/copy/offers";

// Skeleton cards with the geometry of OfferCard, so nothing shifts when the list arrives (FES-001 sections 11.3 and 12.5).
export function OffersLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="sr-only">{copy["board.hero.title"]}</h1>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-6 w-full max-w-prose" />
      </div>
      <Skeleton className="h-11 w-full rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-40 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
