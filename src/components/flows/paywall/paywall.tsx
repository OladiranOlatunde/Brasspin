"use client";

import { useState } from "react";
import { InlineNotice } from "@/components/kit/inline-notice";
import { PageHeader } from "@/components/shell/page-header";

type PaywallProps = { state: "founding" | "standard"; foundingSpotsLeft?: number };
const items = [
  "Shown to every creator on the board",
  "Hire up to 10 creators, paid separately",
  "Terms, link page, tracking and receipts included",
  "No commission and no creator fees",
  "No applicants in 30 days? We extend it 30 days, free",
];

export function Paywall({ state, foundingSpotsLeft }: PaywallProps) {
  const [message, setMessage] = useState("");
  const isFounding = state === "founding";

  return <main className="mx-auto max-w-2xl">
    <a className="text-sm font-medium underline" href="/founder/offers/new">Back to edit</a>
    <PageHeader title="Publish your offer" />
    <section className="rounded-xl border border-line bg-paper p-6 sm:p-8" aria-labelledby="listing-heading">
      {isFounding ? <>
        <h2 id="listing-heading" className="text-xl font-semibold">You’re a Founding Partner</h2>
        <p className="mt-5 font-mono text-4xl font-medium">$0 <span className="text-base text-ink-muted">· a $39 value</span></p>
        <p className="mt-1">Your first 30-day listing is on us.</p>
        <ul className="mt-6 space-y-3">
          <li>✓ A Founding Partner badge on your offer</li><li>✓ Everything in a standard listing</li><li>✓ No card needed</li>
        </ul>
        {typeof foundingSpotsLeft === "number" ? <p className="mt-6 border-t border-line pt-4 text-sm">{foundingSpotsLeft} of 30 founding spots left</p> : null}
      </> : <>
        <h2 id="listing-heading" className="text-xl font-semibold">Publish your offer</h2>
        <p className="mt-5 font-mono text-5xl font-medium tracking-tight">$39</p>
        <p className="mt-1">one listing · live for 30 days</p>
        <ul className="mt-6 space-y-3 border-t border-line pt-5">
          {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
        <p className="mt-6 border-t border-line pt-5 font-medium">You pay creators directly. We never hold your money.</p>
        <p className="mt-3 text-sm text-ink-muted">Secure checkout. Receipt sent to your email.</p>
      </>}
    </section>
    <p className="mt-3 text-sm text-ink-muted">{!isFounding ? "An extension is not a refund. It applies when no complete application arrives in your first 30 days." : "Founding Partner includes a badge and one free first listing."}</p>
    <div className="mt-6 flex flex-wrap gap-3">
      <button className="rounded-md bg-ink px-5 py-3 font-medium text-paper" type="button" onClick={() => setMessage(isFounding ? "The founding slot claim is not connected in this preview." : "Secure checkout is not connected in this preview.")}>{isFounding ? "Claim your free spot and publish" : "Publish for $39"}</button>
      <a className="rounded-md border border-line px-5 py-3 font-medium" href="/founder/offers/new">Save as draft</a>
    </div>
    {message ? <div className="mt-4" role="status"><InlineNotice tone="info">{message}</InlineNotice></div> : null}
    <details className="mt-8 rounded-lg border border-line bg-paper p-4">
      <summary className="cursor-pointer font-medium">What if nobody applies?</summary>
      <p className="mt-3 text-sm">If no complete application arrives in 30 days, we extend your listing once, for another 30 days, at no charge. It’s an extension, not a refund.</p>
    </details>
    <details className="mt-3 rounded-lg border border-line bg-paper p-4">
      <summary className="cursor-pointer font-medium">Do you take a cut of what I pay creators?</summary>
      <p className="mt-3 text-sm">No. You and the creator settle directly. We record the statement and the receipt.</p>
    </details>
    <details className="mt-3 rounded-lg border border-line bg-paper p-4">
      <summary className="cursor-pointer font-medium">Can I change my offer after publishing?</summary>
      <p className="mt-3 text-sm">Yes, until a creator is accepted. After that, the accepted terms are locked for that deal.</p>
    </details>
    <details className="mt-3 rounded-lg border border-line bg-paper p-4">
      <summary className="cursor-pointer font-medium">What do I pay to re-hire a past creator?</summary>
      <p className="mt-3 text-sm">Nothing. Re-hiring a past creator is free. A new public listing is $39.</p>
    </details>
  </main>;
}
