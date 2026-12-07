"use client";

import Link from "next/link";
import { useState } from "react";
import { BRAND } from "@/config/brand";
import { fillCopy } from "@/components/copy/fill-copy";
import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { InlineNotice } from "@/components/kit/inline-notice";
import { formatCents } from "@/components/money/currency";
import { formatUsdInput, parseUsdInput } from "@/lib/money";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";

export type HandshakeState = "statement_issued" | "paid_marked" | "completed" | "completed_unacknowledged" | "disputed";
type Role = "founder" | "creator";
const statementCents = 75000;

export function PaymentHandshake({ role, initialState, initialAmountCents = statementCents }: { role: Role; initialState: HandshakeState; initialAmountCents?: number }) {
  const [state, setState] = useState(initialState);
  const [method, setMethod] = useState("bank");
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState(formatUsdInput(initialAmountCents));
  const [reason, setReason] = useState("");
  const [showReason, setShowReason] = useState(false);
  const [paidOutside, setPaidOutside] = useState(false);
  const [error, setError] = useState(false);
  const markedCents = amount === "" ? 0 : (parseUsdInput(amount) ?? 0);

  function markPaid() {
    if (!paidOutside || !reference.trim() || !Number.isSafeInteger(markedCents) || markedCents <= 0) { setError(true); return; }
    setError(false);
    setState("paid_marked");
  }
  function acknowledge() { setState("completed"); }
  function dispute() {
    if (!reason) { setError(true); return; }
    setError(false);
    setState("disputed");
  }

  return <div className="mx-auto max-w-2xl">
    <PageHeader title={copy["ph.title"]} />
    <section className="rounded-xl border border-line bg-paper p-6" aria-labelledby="statement-total">
      <p className="text-sm text-ink-muted">{copy["ph.statement"]}</p>
      <div className="mt-4 flex justify-between border-b border-line pb-4"><h2 id="statement-total" className="font-medium">{copy["ph.amount"]}</h2><p className="font-mono text-2xl">{formatCents(statementCents)}</p></div>
      <p className="mt-3 text-sm text-ink-muted">{copy["ph.due"]}</p>
      <p className="mt-4 text-sm">{fillCopy(copy["ph.trust"], { brand: BRAND.name })}</p>
    </section>

    {role === "founder" && state === "statement_issued" ? <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="mark-heading">
      <h2 id="mark-heading" className="text-lg font-semibold">{copy["ph.cta.founder"]}</h2>
      <p className="mt-2 text-sm text-ink-muted">{copy["ph.helper.founder"]}</p>
      <label className="mt-4 block text-sm font-medium" htmlFor="payment-method">{copy["ph.method"]}</label>
      <select id="payment-method" className="mt-1 min-h-11 w-full rounded-md border border-line bg-paper px-3" value={method} onChange={(event) => setMethod(event.target.value)}>
        {["bank", "paypal", "wise", "other"].map((item) => <option key={item} value={item}>{copy[`ph.method.${item}` as keyof typeof copy]}</option>)}
      </select>
      <label className="mt-4 block text-sm font-medium" htmlFor="payment-reference">{copy["ph.reference"]}</label>
      <p className="mt-1 text-sm text-ink-muted">{copy["ph.reference.help"]}</p>
      <input id="payment-reference" className="mt-1 min-h-11 w-full rounded-md border border-line px-3" value={reference} onChange={(event) => setReference(event.target.value)} />
      <label className="mt-4 flex min-h-11 items-center gap-3 text-sm" htmlFor="paid-outside"><input id="paid-outside" type="checkbox" checked={paidOutside} onChange={(event) => setPaidOutside(event.target.checked)} className="size-5 accent-brand" />{copy["ph.confirm.external"]}</label>
      <label className="mt-4 block text-sm font-medium" htmlFor="payment-amount">{copy["ph.currency"]}</label>
      <input id="payment-amount" className="mt-1 min-h-11 w-full rounded-md border border-line px-3 font-mono" inputMode="decimal" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
      {error ? <p className="mt-3 text-sm text-disputed" role="alert">{copy["ph.error.form"]}</p> : null}
      <Button className="mt-4" disabled={!paidOutside} onClick={markPaid}>{copy["ph.cta.founder"]}</Button>
    </section> : null}

    {role === "founder" && state === "paid_marked" ? <div className="mt-5"><InlineNotice tone="info">{copy["ph.sent.founder"]}</InlineNotice><p className="mt-3 text-sm">{formatCents(markedCents)} marked using {copy[`ph.method.${method}` as keyof typeof copy]}; {fillCopy(copy["ph.reference.saved"], { reference })}</p></div> : null}

    {role === "creator" && state === "statement_issued" ? <section className="mt-5 rounded-xl border border-line bg-paper p-6"><h2 className="text-lg font-semibold">{copy["ph.statement"]}</h2><p className="mt-2">{copy["ph.due"]}</p></section> : null}

    {role === "creator" && state === "paid_marked" ? <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="creator-response">
      <h2 id="creator-response" className="text-lg font-semibold">{copy["ph.sent.creator"]}</h2>
      {markedCents !== statementCents ? <p className="mt-3 rounded-md bg-sunken p-3 text-sm">{fillCopy(copy["ph.mismatch"], { marked: formatCents(markedCents), total: formatCents(statementCents) })}</p> : <p className="mt-3 text-sm">{fillCopy(copy["ph.marked.equal"], { marked: formatCents(markedCents) })}</p>}
      <p className="mt-3 text-sm text-ink-muted">{copy["ph.window"]}</p>
      <div className="mt-4 flex flex-wrap gap-3"><Button onClick={acknowledge}>{copy["ph.cta.creator"]}</Button><Button variant="secondary" onClick={() => setShowReason(true)}>{copy["ph.problem"]}</Button></div>
      {showReason ? <div className="mt-4 border-t border-line pt-4"><fieldset><legend className="font-medium">{copy["ph.reason"]}</legend>{(["amount", "missing", "other"] as const).map((item) => <label key={item} className="mt-2 flex min-h-11 items-center gap-2"><input type="radio" name="dispute-reason" value={item} checked={reason === item} onChange={() => setReason(item)} />{copy[`ph.reason.${item}`]}</label>)}</fieldset>{error ? <p role="alert" className="mt-2 text-sm text-disputed">{copy["ph.error.reason"]}</p> : null}<Button className="mt-3" variant="secondary" onClick={dispute}>{copy["ph.cta.dispute"]}</Button></div> : null}
    </section> : null}

    {state === "completed" ? <div className="mt-5"><InlineNotice tone="info">{copy["ph.settled"]}</InlineNotice><Link className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-primary px-6 text-label text-on-primary" href="/r/sample-receipt">{copy["ph.receipt"]}</Link></div> : null}
    {state === "completed_unacknowledged" ? <div className="mt-5"><InlineNotice tone="info">{copy["ph.unacknowledged"]}</InlineNotice><Link className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-primary px-6 text-label text-on-primary" href="/r/sample-receipt">{copy["ph.receipt"]}</Link></div> : null}
    {state === "disputed" ? <section className="mt-5 rounded-xl border border-line bg-paper p-6"><InlineNotice tone="warn">{fillCopy(copy["ph.dispute"], { brand: BRAND.name })}</InlineNotice><Link className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-line px-5" href={`/${role}/deals/sample/dispute`}>{copy["ph.resolve"]}</Link></section> : null}
  </div>;
}
