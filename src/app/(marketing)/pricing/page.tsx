import type { Metadata } from "next";
import { PRICING_COPY as copy } from "@/components/copy/pricing";
import { loadActivePass, loadSeats } from "@/components/pricing/load-pricing";
import { pricingView } from "@/components/pricing/pricing-model";
import { PricingView } from "@/components/pricing/pricing-view";
import { readCheckoutGate } from "@/config/feature-flags";

export const metadata: Metadata = { title: copy["pricing.title"] };

// The seat count and the founder's own pass are read per request.
export const dynamic = "force-dynamic";

// /pricing. Prices, the seat total and the deal limits are configuration. The seat count comes from GET
// /api/v1/passes/seats, and a signed-in founder's active pass from GET /api/v1/passes. The buy button exists only
// when the founder has opened the gate (PASS_CHECKOUT_ENABLED with the approved seller and refund terms). Until
// then this is the pilot page.
export default async function PricingPage() {
  const [seats, active] = await Promise.all([loadSeats(), loadActivePass()]);
  const view = pricingView({ gate: readCheckoutGate(), seats, active });
  return (
    <div className="mx-auto w-full max-w-marketing px-4 py-12 md:px-6 lg:px-8 lg:py-16">
      <PricingView view={view} />
    </div>
  );
}
