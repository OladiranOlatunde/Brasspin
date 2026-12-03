import Link from "next/link";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { Money } from "@/components/kit/money";
import { cn } from "@/components/cn";
import { deliverableLine, deliverableTypeLabel, slotsLabel } from "./offer-labels";
import type { OfferView } from "./offer-types";

type OfferCardProps = {
  offer: OfferView;
  href?: string;
  className?: string;
};

// Board card. Hierarchy: pay, then what, then who, then slots (FES-001 section 17.7).
// The underlined headline link stretches over the whole card, so the card is one target and the link is not colour-only.
export function OfferCard({ offer, href, className }: OfferCardProps) {
  const first = offer.deliverables[0];
  const headline = offer.pitch || offer.startupName;
  return (
    <article
      className={cn(
        "relative flex flex-col gap-3 rounded-xl border border-line bg-surface p-4",
        href && "hover:border-line-strong",
        className,
      )}
    >
      <div className="flex items-baseline gap-2">
        {offer.payCents === null ? (
          <span className="num text-num-lg text-ink-muted">—</span>
        ) : (
          <Money cents={offer.payCents} size="lg" />
        )}
        <span className="text-caption text-ink-muted">{copy["of.perCreator"]}</span>
      </div>
      <h3 className="text-body text-ink">
        {href ? (
          <Link href={href} className="underline underline-offset-2 after:absolute after:inset-0">
            {headline}
          </Link>
        ) : (
          headline
        )}
      </h3>
      <ul className="flex flex-wrap gap-2">
        {offer.deliverableType ? (
          <li className="rounded-full bg-sunken px-2 text-micro text-ink-soft">
            {deliverableTypeLabel(offer.deliverableType)}
          </li>
        ) : null}
        {first ? (
          <li className="rounded-full bg-sunken px-2 text-micro text-ink-soft">{deliverableLine(first)}</li>
        ) : null}
      </ul>
      <div className="flex items-center justify-between gap-2 text-caption text-ink-muted">
        <span className="text-label text-ink">{offer.startupName}</span>
        <span>{offer.status === "full" ? copy["of.closed"] : slotsLabel(offer.slotsLeft, offer.slotsTotal)}</span>
      </div>
    </article>
  );
}
