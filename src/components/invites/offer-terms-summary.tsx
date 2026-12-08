import type { ReactNode } from "react";
import { INVITES_COPY as copy } from "@/components/copy/invites";
import { fillCopy } from "@/components/copy/fill-copy";
import { Money } from "@/components/kit/money";
import { termsBonusLines } from "./invite-terms";
import { lineText } from "./terms-block";
import type { FounderOfferSummary } from "./invite-types";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-3 last:border-b-0 sm:flex-row sm:gap-4">
      <dt className="text-label text-ink-muted sm:w-40 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 text-body text-ink">{children}</dd>
    </div>
  );
}

export function rightsLines(rights: FounderOfferSummary["rights"]): string[] {
  const lines: string[] = [];
  if (rights.organicRepost) lines.push(copy["founder.invite.summary.rights.organic_repost"]);
  if (rights.paidAdsDays > 0) lines.push(fillCopy(copy["founder.invite.summary.rights.paid_ads"], { days: rights.paidAdsDays }));
  if (rights.sparkCode) lines.push(copy["founder.invite.summary.rights.spark_code"]);
  if (rights.crossPost) lines.push(copy["founder.invite.summary.rights.cross_post"]);
  if (rights.collabPost) lines.push(copy["founder.invite.summary.rights.collab_post"]);
  return lines.length > 0 ? lines : [copy["founder.invite.summary.rights.none"]];
}

// The offer's own terms beside the invite form, as the server holds them: fees, deliverable count, rights and every
// bonus condition. Amounts are the offer's integer cents; nothing is worked out here. The creator's screen shows the
// same terms with due dates and the payment schedule.
export function OfferTermsSummary({ offer }: { offer: FounderOfferSummary }) {
  const lines = termsBonusLines(offer.terms, offer.deliverableType ?? "sponsored_distribution");
  return (
    <dl>
      <Row label={copy["invite.terms.base"]}>
        <Money cents={offer.terms.baseCents} size="lg" />
      </Row>
      <Row label={copy["invite.terms.cap"]}>
        <Money cents={offer.terms.totalCapCents} size="lg" />
      </Row>
      <Row label={copy["founder.invite.summary.make"]}>
        {offer.deliverablesTotal === 1 ? copy["founder.invite.summary.deliverables.one"] : fillCopy(copy["founder.invite.summary.deliverables"], { n: offer.deliverablesTotal })}
      </Row>
      <Row label={copy["invite.terms.rights"]}>
        <ul className="flex flex-col gap-1">
          {rightsLines(offer.rights).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Row>
      <Row label={copy["invite.terms.payment"]}>{copy["founder.invite.summary.payment"]}</Row>
      <Row label={copy["invite.terms.bonus"]}>
        <ul className="flex flex-col gap-1">
          {lines.map((line, index) => (
            <li key={`${line.kind}-${index}`}>{lineText(line)}</li>
          ))}
        </ul>
      </Row>
    </dl>
  );
}
