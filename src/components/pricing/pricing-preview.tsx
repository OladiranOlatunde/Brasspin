"use client";

import { PricingView } from "./pricing-view";
import type { PricingView as View, StartCheckout } from "./pricing-types";

// The sample checkout always answers "not open": a review page must never start a real purchase.
const sampleCheckout: StartCheckout = async () => ({ ok: false, reason: "not_open" });

export function PricingPreview({ view }: { view: View }) {
  return <PricingView view={view} startCheckout={sampleCheckout} />;
}
