import { APPLY_COPY as copy } from "@/components/copy/apply";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatCents } from "@/components/money/currency";
import { deliverableLine } from "@/components/offers/offer-labels";
import type { OfferView } from "@/components/offers/offer-types";

// The plain-language restatement above the application (FES-001 section 17.2): pay, deliverables and dates,
// usage rights, payment timing. It only restates fields the offer already carries and does no money maths.
export function termsParagraph(offer: OfferView): string {
  const deliverables = offer.deliverables.map(deliverableLine).join("; ");
  const rights = offer.usageRights ? copy[`ap.terms.rights.${offer.usageRights}`] : "";
  const values = {
    startup: offer.startupName,
    deliverables,
    rights,
  };
  const timing = offer.paymentDays;
  const text = timing === undefined
    ? offer.payCents === null
      ? fillCopy(copy["ap.terms.paragraph.nopay.noTiming"], values)
      : fillCopy(copy["ap.terms.paragraph.noTiming"], { ...values, pay: formatCents(offer.payCents) })
    : offer.payCents === null
      ? fillCopy(copy["ap.terms.paragraph.nopay"], { ...values, days: timing })
      : fillCopy(copy["ap.terms.paragraph"], { ...values, pay: formatCents(offer.payCents), days: timing });
  return text.replace(/\s{2,}/g, " ").trim();
}
