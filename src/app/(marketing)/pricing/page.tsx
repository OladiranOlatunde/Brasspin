import type { Metadata } from "next";
import Link from "next/link";
import { PRICING_COPY as copy } from "@/components/copy/pricing";
import { fillCopy } from "@/components/copy/fill-copy";
import { InlineNotice } from "@/components/kit/inline-notice";
import { PassCards } from "@/components/pricing/pass-cards";
import { pricingModel } from "@/components/pricing/pricing-model";
import { BRAND } from "@/config/brand";
import { PASS_CONFIG } from "@/server/passes/pricing";

export const metadata: Metadata = { title: "Pricing" };

// Pilot state: purchases are not open, so there is no buy button and no radio. The checkout states of
// docs/design/pricing-and-invite.md section 3 wait on approved seller, refund and tax terms (section 10).
export default function PricingPage() {
  const model = pricingModel(PASS_CONFIG);
  return (
    <div className="mx-auto flex w-full max-w-marketing flex-col gap-8 px-4 py-12 md:px-6 lg:px-8 lg:py-16">
      <header className="flex flex-col gap-3">
        <h1 className="max-w-3xl text-title-1 font-semibold text-ink">{copy["pr.title"]}</h1>
        <p className="max-w-prose text-body text-ink-soft">{copy["pr.lead"]}</p>
      </header>
      <InlineNotice tone="info">
        <strong className="font-semibold">{copy["pr.pilot.title"]}.</strong> {copy["pr.pilot.body"]}
      </InlineNotice>
      <PassCards model={model} />
      <p className="max-w-prose text-body text-ink-soft">{fillCopy(copy["pr.disclosure"], { brand: BRAND.name })}</p>
      <p>
        <Link href="/" className="text-body text-brand underline underline-offset-4">
          {copy["pr.back"]}
        </Link>
      </p>
    </div>
  );
}
