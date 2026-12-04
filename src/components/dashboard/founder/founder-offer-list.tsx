import Link from "next/link";
import { FOUNDER_COPY as copy } from "@/components/copy/founder-dashboard";
import { fillCopy } from "@/components/copy/fill-copy";
import { Money } from "@/components/kit/money";
import { formatDay } from "@/components/offers/format-day";
import { slotsLabel } from "@/components/offers/offer-labels";
import type { FounderOfferRow } from "./founder-types";

// The founder's own offers, mine / drafts / published (FES-001 section 12.1, Offers tab).
export function FounderOfferList({ offers }: { offers: readonly FounderOfferRow[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {offers.map((offer) => (
        <li key={offer.title} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <Link href={offer.href} className="min-w-0 text-body text-ink underline underline-offset-2">
              {offer.title}
            </Link>
            <Money cents={offer.payCents} />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-label text-ink">{copy[`fd.offer.${offer.status}`]}</span>
            {offer.status === "live" || offer.status === "paused" || offer.status === "filled" ? (
              <span className="text-caption text-ink-soft">{slotsLabel(offer.slotsLeft, offer.slotsTotal)}</span>
            ) : null}
          </div>
          {offer.listingEndsOn ? (
            <p className="text-caption text-ink-muted">
              {fillCopy(copy["fd.offer.until"], { date: formatDay(offer.listingEndsOn) })}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
