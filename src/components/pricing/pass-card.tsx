import type { ReactNode } from "react";
import { PRICING_COPY as copy } from "@/components/copy/pricing";
import { fillCopy } from "@/components/copy/fill-copy";
import { Money } from "@/components/kit/money";
import { cn } from "@/components/cn";
import { MoneyText } from "./money-text";
import { cardFacts } from "./pricing-model";
import type { PassOption } from "./pricing-types";

type PassCardProps = {
  option: PassOption;
  maxActiveDealsPerOffer: number;
  founderSeats: number;
  // Present when the card can be chosen: a native radio laid over the whole card, so a tap anywhere selects it.
  choice?: { name: string; checked: boolean; disabled: boolean; reason?: string; onSelect: () => void; inputId?: string; invalid: boolean };
  idPrefix: string;
};

function Facts({ option, maxActiveDealsPerOffer, founderSeats, idPrefix }: Omit<PassCardProps, "choice">): ReactNode {
  const facts = cardFacts(option);
  if (option.kind === "campaign") {
    return (
      <>
        <p id={`${idPrefix}-detail`} className="text-body text-ink-soft">
          {fillCopy(copy["pricing.campaign.detail"], { max_deals: facts.maxDeals ?? 0 })}
        </p>
        <ul className="flex flex-col gap-1 text-caption text-ink-muted">
          {facts.perDeal.map(({ deals, cents }) => (
            <li key={deals}>
              {deals === 1 ? (
                <MoneyText template={copy["pricing.campaign.single"]} moneyKey="per_deal" cents={cents} />
              ) : (
                <MoneyText template={copy["pricing.campaign.math"]} moneyKey="per_deal" cents={cents} values={{ max_deals: deals }} />
              )}
            </li>
          ))}
        </ul>
      </>
    );
  }
  return (
    <>
      <p id={`${idPrefix}-detail`} className="text-body text-ink-soft">
        {fillCopy(copy["pricing.annual.detail"], { max_active_deals: maxActiveDealsPerOffer, months: facts.months ?? 0 })}
      </p>
      <p className="text-caption text-ink-muted">{fillCopy(copy["pricing.annual.available"], { seats: founderSeats })}</p>
      {facts.seatsLeft !== null ? (
        <p className="text-caption text-ink-muted">{fillCopy(copy["pricing.annual.seats_left"], { seats_left: facts.seatsLeft, seats: founderSeats })}</p>
      ) : null}
      <ul className="flex flex-col gap-1 text-caption text-ink-muted">
        {facts.perDeal.map(({ deals, cents }) => (
          <li key={deals}>
            <MoneyText template={copy["pricing.annual.math"]} moneyKey="per_deal" cents={cents} values={{ deals }} />
          </li>
        ))}
      </ul>
    </>
  );
}

// One pass. The name is an h2 and the price carries its unit; the example lines come from the server's per-deal
// figures. Never preselected, never badged as the better deal.
export function PassCard(props: PassCardProps) {
  const { option, choice, idPrefix } = props;
  const facts = cardFacts(option);
  const name = option.kind === "campaign" ? copy["pricing.campaign.name"] : copy["pricing.annual.name"];
  const unit =
    option.kind === "campaign" ? copy["pricing.campaign.unit"] : fillCopy(copy["pricing.annual.unit"], { months: facts.months ?? 0 });
  const unavailable = choice?.disabled === true;
  return (
    <div
      className={cn(
        "group relative flex min-h-14 flex-col gap-2 rounded-xl border bg-surface p-4 text-ink sm:p-6",
        choice
          ? "has-checked:border-brand has-checked:bg-brand-tint has-checked:ring-2 has-checked:ring-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
          : null,
        choice?.invalid ? "border-disputed" : "border-field-edge",
        unavailable && "bg-sunken text-ink-disabled",
      )}
    >
      {choice ? (
        <input
          type="radio"
          id={choice.inputId}
          name={choice.name}
          value={option.kind}
          checked={choice.checked}
          disabled={choice.disabled}
          onChange={choice.onSelect}
          aria-labelledby={`${idPrefix}-name`}
          aria-describedby={`${idPrefix}-detail${unavailable && choice.reason ? ` ${idPrefix}-reason` : ""}`}
          className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <h2 id={`${idPrefix}-name`} className="text-title-2 font-semibold">
          {name}
        </h2>
        {choice ? (
          <span aria-hidden="true" className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-field-edge group-has-checked:border-brand">
            <span className="size-2.5 rounded-full bg-brand opacity-0 group-has-checked:opacity-100" />
          </span>
        ) : null}
      </div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <Money cents={facts.priceCents} size="xl" />
        <span className="text-caption text-ink-muted">{unit}</span>
      </p>
      <Facts {...props} />
      {unavailable && choice?.reason ? (
        <p id={`${idPrefix}-reason`} className="text-caption text-ink-soft">
          {choice.reason}
        </p>
      ) : null}
    </div>
  );
}
