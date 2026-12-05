import { APPLY_COPY as copy } from "@/components/copy/apply";
import { fillCopy } from "@/components/copy/fill-copy";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import type { OfferView } from "@/components/offers/offer-types";
import { APPLY_LIMITS } from "./apply-limits";
import { termsParagraph } from "./terms-summary";

// Read-only restatement of the offer's terms, above the form (FES-001 section 17.2). The founder agreed to them by
// publishing the offer; only the creator confirms, within 72 hours of being accepted (R22, ADR-023).
export function TermsCard({ offer }: { offer: OfferView }) {
  return (
    <Card>
      <CardTitle as="h2">{copy["ap.terms.title"]}</CardTitle>
      <p className="mt-2 max-w-prose text-body text-ink">{termsParagraph(offer)}</p>
      <p className="mt-2 max-w-prose text-caption text-ink-muted">
        {fillCopy(copy["ap.terms.agreed"], { startup: offer.startupName, hours: APPLY_LIMITS.CONFIRM_HOURS })}
      </p>
    </Card>
  );
}
