import { PRICING_COPY as copy } from "@/components/copy/pricing";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatDay } from "@/components/offers/format-day";
import { FOUNDING_ANNUAL_SEATS, MAX_SLOTS_PER_OFFER } from "@/config/constants";
import { passOptions } from "@/server/passes/pricing";
import type { CheckoutPolicy, PassKind, PassOption, PricingView } from "./pricing-types";

// Facts a pass card shows, read straight off the server's option. Nothing here adds, divides or rounds money.
export type CardFacts = {
  kind: PassKind;
  priceCents: number;
  maxDeals: number | null;
  months: number | null;
  perDeal: readonly { deals: number; cents: number }[];
  seatsLeft: number | null;
};

export function cardFacts(option: PassOption): CardFacts {
  return {
    kind: option.kind,
    priceCents: option.price_cents,
    maxDeals: option.max_deals,
    months: option.months,
    perDeal: option.per_deal_cents_at,
    seatsLeft: option.seats_left,
  };
}

// Open states need the approved seller and refund terms; without them purchases are not open (D-29).
export function viewFor(input: { options: readonly PassOption[]; policy: CheckoutPolicy | null; maxActiveDealsPerOffer: number; founderSeats: number }): PricingView {
  const { options, policy, maxActiveDealsPerOffer, founderSeats } = input;
  if (policy === null) return { state: "pilot", options, maxActiveDealsPerOffer, founderSeats };
  const annual = options.find((option) => option.kind === "founding_annual");
  const soldOut = annual !== undefined && annual.seats_left === 0;
  return { state: soldOut ? "annual_sold_out" : "ready", policy, options, maxActiveDealsPerOffer, founderSeats };
}

export function canContinue(selected: PassKind | null, state: PricingView["state"]): boolean {
  if (selected === null) return false;
  if (state === "ready") return true;
  return state === "annual_sold_out" && selected === "campaign";
}

// The checkout page is on another site, so only an https address is followed.
export function isSafeCheckoutUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

// A seat count is shown only when the server just read it. Where it did not, the count is absent, never a guess.
export function withoutSeatCount(options: readonly PassOption[]): PassOption[] {
  return options.map((option) => ({ ...option, seats_left: null }));
}

export type PricingInputs = {
  gate: CheckoutPolicy | null; // null: purchases are closed
  seats: { total: number; left: number } | null; // null: the server could not be asked
  active: { kind: PassKind; dealLimit: number | null; endsOn: string | null } | null; // the signed-in founder's active pass
};

// The one place /pricing decides its state. Prices, limits and the seat total are configuration; the seat count is the
// server's answer or absent. A founder with an active pass is told so and offered no second purchase.
export function pricingView({ gate, seats, active }: PricingInputs): PricingView {
  const common = { maxActiveDealsPerOffer: MAX_SLOTS_PER_OFFER, founderSeats: seats?.total ?? FOUNDING_ANNUAL_SEATS };
  const options = seats ? passOptions(seats.left) : withoutSeatCount(passOptions(FOUNDING_ANNUAL_SEATS));
  if (active) {
    const campaign = active.kind === "campaign";
    return {
      state: "owned",
      passName: campaign ? copy["pricing.campaign.name"] : copy["pricing.annual.name"],
      remaining: campaign
        ? fillCopy(copy["pricing.owned.campaign"], { deals: active.dealLimit ?? 0 })
        : active.endsOn
          ? fillCopy(copy["pricing.owned.annual"], { date: formatDay(active.endsOn) })
          : "",
      options,
      ...common,
    };
  }
  // Open for sale but no seat answer: say so rather than sell against a count nobody read.
  if (gate !== null && seats === null) return { state: "availability_unknown" };
  return viewFor({ options, policy: gate, ...common });
}
