import { APPLY_COPY as copy } from "@/components/copy/apply";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import type { OfferView } from "@/components/offers/offer-types";
import { termsParagraph } from "./terms-summary";

// Read-only restatement of the offer's terms, above the form (FES-001 section 17.2).
export function TermsCard({ offer }: { offer: OfferView }) {
  return (
    <Card>
      <CardTitle as="h2">{copy["ap.terms.title"]}</CardTitle>
      <p className="mt-2 max-w-prose text-body text-ink">{termsParagraph(offer)}</p>
    </Card>
  );
}
