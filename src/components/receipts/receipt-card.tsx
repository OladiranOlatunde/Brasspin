import { fillCopy } from "@/components/copy/fill-copy";
import { RECEIPT_COPY as copy } from "@/components/copy/receipts";
import { Money } from "@/components/kit/money";
import { formatDay } from "@/components/offers/format-day";
import { BRAND } from "@/config/brand";
import type { ReceiptData } from "./contract";
import { creatorLabel, resultLines } from "./receipt-model";

type ReceiptCardProps = {
  receipt: ReceiptData;
  // Private receipts always carry the amount; a public one carries it only when the founder allowed it.
  showAmountNote: boolean;
  headingLevel: "h1" | "h2";
};

// The receipt itself (PRD US-12, FES-001 17.5): parties, dates, itemised results with their sources, the payment record,
// the confirmation, the hash line and the limitation. It has no controls, so the same card is used for the private
// receipt and the public page. Every figure and name comes from the receipt; nothing is typed here.
export function ReceiptCard({ receipt, showAmountNote, headingLevel }: ReceiptCardProps) {
  const lines = resultLines(receipt);
  const Heading = headingLevel;
  const Section = headingLevel === "h1" ? "h2" : "h3";
  const paidDate = formatDay(receipt.paid_marked_on);
  return (
    <article className="rounded-2xl border border-line bg-paper p-6 sm:p-8" aria-labelledby="receipt-offer">
      <header className="border-b border-line pb-5">
        <p className="text-caption text-ink-muted">{copy["rc.offer"]}</p>
        <Heading id="receipt-offer" className="mt-1 text-title-2 font-semibold text-ink">
          {receipt.startup_name} · {receipt.offer_title}
        </Heading>
        <p className="mt-3 text-body text-ink">
          {copy["rc.creator"]}: {creatorLabel(receipt)} · {copy["rc.founder"]}: {receipt.startup_name}
        </p>
        <p className="mt-1 text-body text-ink-muted">{fillCopy(copy["rc.deal.completed"], { date: formatDay(receipt.completed_on) })}</p>
      </header>

      <section className="py-5" aria-labelledby="receipt-deliverables">
        <Section id="receipt-deliverables" className="text-label font-semibold text-ink">{copy["rc.deliverables"]}</Section>
        <p className="mt-2 text-body text-ink">{fillCopy(copy["rc.deliverables.count"], { ...receipt.deliverables })}</p>
      </section>

      <section className="border-t border-line py-5" aria-labelledby="receipt-results">
        <Section id="receipt-results" className="text-label font-semibold text-ink">{copy["rc.results"]}</Section>
        {lines.length === 0 ? (
          <p className="mt-3 text-body text-ink-muted">{copy["rc.results.none"]}</p>
        ) : (
          <dl className="mt-3 space-y-3">
            {lines.map((line) => (
              <div key={line.kind} className="flex justify-between gap-4">
                <dt className="text-body text-ink">{line.label}</dt>
                <dd className="text-right text-body text-ink">
                  {line.value} <span className="text-caption text-ink-muted">· {line.source}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-4 text-caption text-ink-muted">{fillCopy(copy["rc.window"], { days: receipt.attribution_window_days })}</p>
        <p className="mt-1 text-caption text-ink-muted">{copy["rc.attrib"]}</p>
      </section>

      <section className="border-t border-line py-5" aria-labelledby="receipt-payment">
        <Section id="receipt-payment" className="text-label font-semibold text-ink">{copy["rc.payment.record"]}</Section>
        <p className="mt-3 text-body text-ink">{fillCopy(copy["rc.paid.date"], { date: paidDate })}</p>
        {receipt.paid_within_agreed_days === null ? null : (
          <p className="mt-1 text-caption text-ink-muted">{receipt.paid_within_agreed_days ? copy["rc.timeliness.on"] : copy["rc.timeliness.late"]}</p>
        )}
        {receipt.amount_cents !== null ? (
          <p className="mt-4 flex items-center justify-between border-t border-line pt-4 text-body-lg font-semibold text-ink">
            <span>{copy["rc.amount"]}</span>
            <Money cents={receipt.amount_cents} size="lg" />
          </p>
        ) : showAmountNote ? (
          <p className="mt-4 text-caption text-ink-muted">{copy["rc.amount.private"]}</p>
        ) : null}
      </section>

      <footer className="border-t border-line pt-5">
        <p className="text-label font-medium text-ink">
          {fillCopy(receipt.creator_name ? copy["rc.confirmed"] : copy["rc.confirmed.unnamed"], {
            creator: receipt.creator_name ?? "",
            date: formatDay(receipt.confirmed_by_creator_on),
          })}
        </p>
        <p className="num mt-2 text-caption text-ink-muted">{fillCopy(copy["rc.hash"], { hash: receipt.short_hash })}</p>
        <p className="mt-2 text-caption text-ink-muted">{copy["rc.limit"]}</p>
        <p className="mt-3 text-caption text-ink-muted">{fillCopy(copy["rc.footer"], { brand: BRAND.name })}</p>
      </footer>
    </article>
  );
}
