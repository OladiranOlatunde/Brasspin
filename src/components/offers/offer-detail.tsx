import type { ReactNode } from "react";
import { fillCopy } from "@/components/copy/fill-copy";
import { OFFER_BUILDER_COPY as builderCopy } from "@/components/copy/offer-builder";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import { InlineNotice } from "@/components/kit/inline-notice";
import { Money } from "@/components/kit/money";
import { BRAND } from "@/config/brand";
import { deliverableLine, deliverableTypeLabel, objectiveLabel, slotsLabel, usageRightsLabel } from "./offer-labels";
import type { OfferView } from "./offer-types";

type OfferDetailProps = {
  offer: OfferView;
  headingLevel?: "h1" | "h2";
  action?: ReactNode;
};

type DealRowProps = {
  label: string;
  children: ReactNode;
};

function DealRow({ label, children }: DealRowProps) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-3 last:border-b-0 sm:flex-row sm:gap-4">
      <dt className="text-label text-ink-muted sm:w-40 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 text-body text-ink">{children}</dd>
    </div>
  );
}

type TextBlockProps = {
  title: string;
  text: string;
};

function TextBlock({ title, text }: TextBlockProps) {
  if (!text.trim()) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-label text-ink-muted">{title}</h3>
      <p className="max-w-prose text-body text-ink whitespace-pre-line">{text}</p>
    </div>
  );
}

// The offer page body. The builder preview and the public page render this same component (FES-001 section 15.4).
export function OfferDetail({ offer, headingLevel: Heading = "h1", action }: OfferDetailProps) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Heading className="text-title-1 font-semibold text-ink">{offer.startupName}</Heading>
        {offer.pitch ? <p className="max-w-prose text-body-lg text-ink-soft">{offer.pitch}</p> : null}
        <p className="text-caption text-ink-muted">{slotsLabel(offer.slotsLeft, offer.slotsTotal)}</p>
      </header>

      {offer.status === "full" ? <InlineNotice tone="info">{copy["of.closed"]}</InlineNotice> : null}
      {offer.status === "ended" ? <InlineNotice tone="info">{copy["of.expired"]}</InlineNotice> : null}

      <Card>
        <CardTitle>{copy["of.deal"]}</CardTitle>
        <dl className="mt-2">
          <DealRow label={copy["of.pay"]}>
            {offer.payCents === null ? (
              <span className="text-ink-muted">—</span>
            ) : (
              <span className="flex items-baseline gap-2">
                <Money cents={offer.payCents} size="lg" />
                <span className="text-caption text-ink-muted">{copy["of.perCreator"]}</span>
              </span>
            )}
          </DealRow>
          {offer.deliverableType ? (
            <DealRow label={copy["of.deliverables"]}>
              <span className="block">{deliverableTypeLabel(offer.deliverableType)}</span>
              {offer.deliverables.length > 0 ? (
                <ul className="mt-1 flex flex-col gap-1">
                  {offer.deliverables.map((row, index) => (
                    <li key={`${row.format}-${row.dueDate}-${index}`} className="num text-num text-ink-soft">
                      {deliverableLine(row)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </DealRow>
          ) : null}
          {offer.objective ? <DealRow label={copy["of.goal"]}>{objectiveLabel(offer.objective)}</DealRow> : null}
          {offer.usageRights ? <DealRow label={copy["of.rights"]}>{usageRightsLabel(offer.usageRights)}</DealRow> : null}
          <DealRow label={copy["of.timing"]}>
            {offer.paymentDays === undefined ? copy["of.api.timing.unavailable"] : fillCopy(builderCopy["ob.pay.timing"], { days: offer.paymentDays })}
          </DealRow>
        </dl>
        <p className="mt-2 text-caption text-ink-muted">{copy["of.disclosure"]}</p>
      </Card>

      <div className="flex flex-col gap-4">
        <TextBlock title={copy["of.audience"]} text={offer.audienceProblem} />
        <TextBlock title={copy["of.show"]} text={offer.mustShow} />
        <TextBlock title={copy["of.avoid"]} text={offer.mustAvoid} />
      </div>

      <Card>
        <CardTitle as="h2">{copy["of.paid.how.title"]}</CardTitle>
        <p className="mt-2 max-w-prose text-body text-ink-soft">
          {fillCopy(copy["of.paid.how.body"], { startup: offer.startupName })}
        </p>
      </Card>

      <Card>
        <CardTitle as="h2">{fillCopy(copy["of.record.title"], { startup: offer.startupName })}</CardTitle>
        <p className="mt-2 text-label text-ink">{fillCopy(copy["record.new"], { brand: BRAND.name })}</p>
        <p className="mt-1 text-body text-ink-soft">{copy["of.record.empty"]}</p>
      </Card>

      {action ? <div>{action}</div> : null}
    </div>
  );
}
