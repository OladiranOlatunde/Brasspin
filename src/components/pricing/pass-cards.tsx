import { PRICING_COPY as copy } from "@/components/copy/pricing";
import { fillCopy } from "@/components/copy/fill-copy";
import { Card } from "@/components/kit/card";
import { Money } from "@/components/kit/money";
import { formatUsd } from "@/lib/money";
import type { PricingModel } from "./pricing-model";

type PassCardsProps = { model: PricingModel };

// Two equal cards, neither marked as preferred and neither selected. Read-only while purchases are closed.
export function PassCards({ model }: PassCardsProps) {
  const { campaign, annual } = model;
  return (
    <ul className="grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2">
      <li>
        <Card className="h-full">
          <div className="flex flex-col gap-3">
            <h2 className="text-title-2 font-semibold text-ink">{copy["pr.campaign.title"]}</h2>
            <p className="flex items-baseline gap-2">
              <Money cents={campaign.priceCents} size="xl" />
              <span className="text-body text-ink-soft">USD {copy["pr.campaign.unit"]}</span>
            </p>
            <p className="text-body text-ink">{fillCopy(copy["pr.campaign.deals"], { max: campaign.maxDeals })}</p>
            <p className="text-body text-ink-soft">
              {fillCopy(copy["pr.campaign.perDeal"], { one: formatUsd(campaign.oneDealCents), many: formatUsd(campaign.fullCents), max: campaign.maxDeals })}
            </p>
            <p className="text-caption text-ink-muted">{copy["pr.fees"]}</p>
          </div>
        </Card>
      </li>
      <li>
        <Card className="h-full">
          <div className="flex flex-col gap-3">
            <h2 className="text-title-2 font-semibold text-ink">{copy["pr.annual.title"]}</h2>
            <p className="flex items-baseline gap-2">
              <Money cents={annual.priceCents} size="xl" />
              <span className="text-body text-ink-soft">USD {fillCopy(copy["pr.annual.unit"], { months: annual.months })}</span>
            </p>
            <p className="text-body text-ink">{fillCopy(copy["pr.annual.deals"], { max: annual.maxDeals, months: annual.months })}</p>
            <p className="text-body text-ink">{fillCopy(copy["pr.annual.seats"], { seats: annual.seats })}</p>
            <p className="text-body text-ink-soft">
              {fillCopy(copy["pr.annual.perDeal"], {
                few: annual.fewDeals,
                fewCost: formatUsd(annual.fewCents),
                many: annual.manyDeals,
                manyCost: formatUsd(annual.manyCents),
              })}
            </p>
            <p className="text-caption text-ink-muted">{copy["pr.examples.note"]}</p>
          </div>
        </Card>
      </li>
    </ul>
  );
}
