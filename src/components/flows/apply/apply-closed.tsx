import Link from "next/link";
import { APPLY_COPY as copy } from "@/components/copy/apply";
import { OFFERS_COPY as offersCopy } from "@/components/copy/offers";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import { CopyButton } from "@/components/kit/copy-button";
import { OfferCard } from "@/components/offers/offer-card";
import type { OfferView } from "@/components/offers/offer-types";
import { buttonStyles } from "@/components/ui/button-styles";

export type ClosedReason = "full" | "ended" | "closed-while-writing";

type ApplyClosedProps = {
  reason: ClosedReason;
  similar: readonly OfferView[];
  keptText?: string;
  boardOpen: boolean; // false: no similar offers and no board links (BOARD_ENABLED off)
};

const TITLE: Record<ClosedReason, string> = {
  full: offersCopy["of.closed"],
  ended: offersCopy["of.expired"],
  "closed-while-writing": copy["ap.closed.title"],
};

// An offer that cannot take an application: full or ended when the page loads, or closed while the creator wrote.
// The creator never loses what they typed (PRD US-04 edge case).
export function ApplyClosed({ reason, similar: similarOffers, keptText, boardOpen }: ApplyClosedProps) {
  const similar = boardOpen ? similarOffers : [];
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="apply-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
          {TITLE[reason]}
        </h1>
        <p className="max-w-prose text-body-lg text-ink-soft">
          {similar.length > 0 ? copy["ap.closed.body"] : copy["ap.closed.none"]}
        </p>
      </header>

      {keptText ? (
        <Card>
          <CardTitle as="h2">{copy["ap.closed.kept.title"]}</CardTitle>
          <p className="mt-2 text-body text-ink-soft">{copy["ap.closed.kept.body"]}</p>
          <p className="mt-3 max-w-prose whitespace-pre-line rounded-lg bg-sunken p-3 text-body text-ink">{keptText}</p>
          <div className="mt-3">
            <CopyButton
              text={keptText}
              label={copy["ap.closed.copy"]}
              copiedLabel={copy["ap.closed.copied"]}
              variant="secondary"
            />
          </div>
        </Card>
      ) : null}

      {similar.length > 0 ? (
        <section aria-labelledby="apply-similar" className="flex flex-col gap-4">
          <h2 id="apply-similar" className="text-title-2 font-semibold text-ink">
            {offersCopy["of.similar"]}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {similar.map((other) => (
              <li key={other.slug} className="flex">
                <OfferCard offer={other} href={`/offers/${other.slug}`} className="w-full" />
              </li>
            ))}
          </ul>
          <Link href="/offers" className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">
            {offersCopy["of.back"]}
          </Link>
        </section>
      ) : boardOpen ? (
        <Link href="/offers" className={buttonStyles({ className: "self-start" })}>
          {offersCopy["of.notfound.action"]}
        </Link>
      ) : null}
    </div>
  );
}
