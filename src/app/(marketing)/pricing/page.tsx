import type { Metadata } from "next";
import { PRICING_COPY as copy } from "@/components/copy/pricing";
import { viewFor, withoutSeatCount } from "@/components/pricing/pricing-model";
import { PricingView } from "@/components/pricing/pricing-view";
import { FOUNDING_ANNUAL_SEATS, MAX_SLOTS_PER_OFFER } from "@/config/constants";
import { passOptions } from "@/server/passes/pricing";

export const metadata: Metadata = { title: copy["pricing.title"] };

// /pricing. Prices, seat total and deal limits come from src/config/constants.ts through passOptions(). Purchases stay
// closed (no seller line or refund terms are approved, D-29), so this page shows the passes and no buy button. No seat
// count is shown until a server read supplies one.
export default function PricingPage() {
  const view = viewFor({
    options: withoutSeatCount(passOptions(FOUNDING_ANNUAL_SEATS)),
    policy: null,
    maxActiveDealsPerOffer: MAX_SLOTS_PER_OFFER,
    founderSeats: FOUNDING_ANNUAL_SEATS,
  });
  return (
    <div className="mx-auto w-full max-w-marketing px-4 py-12 md:px-6 lg:px-8 lg:py-16">
      <PricingView view={view} />
    </div>
  );
}
