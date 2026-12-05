"use client";

import { useState } from "react";
import Link from "next/link";
import { REBOOK_COPY as copy } from "@/components/copy/rebook";
import { fillCopy } from "@/components/copy/fill-copy";
import { InlineNotice } from "@/components/kit/inline-notice";
import { formatCents } from "@/components/money/currency";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";

type CreatorDecision = "invited" | "accepted" | "declined";

export function FounderRebookFlow() {
  const [quantity, setQuantity] = useState("3");
  const [dueDate, setDueDate] = useState("2026-12-19");
  const [amount, setAmount] = useState("500.00");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);
  const amountMatch = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  const cents = amountMatch ? Number(amountMatch[1]) * 100 + Number((amountMatch[2] ?? "").padEnd(2, "0")) : NaN;

  function invite() {
    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1 || !Number.isSafeInteger(cents) || cents <= 0 || !dueDate) { setError(true); return; }
    setError(false);
    setSent(true);
  }

  if (sent) return <div className="mx-auto max-w-2xl"><PageHeader title={copy["rb.title"]} /><InlineNotice tone="info">{copy["rb.sent"]}</InlineNotice><p className="mt-4 text-sm">{copy["rb.private"]}</p><Link className="mt-4 inline-flex min-h-11 items-center underline" href="/creator/invitations/sample">{copy["rb.preview.invitation"]}</Link></div>;

  return <div className="mx-auto flex max-w-2xl flex-col gap-5">
    <PageHeader title={copy["rb.title"]} />
    <p className="text-body-lg">{copy["rb.body"]}</p>
    <InlineNotice tone="info">{copy["rb.private"]}</InlineNotice>
    <section className="rounded-xl border border-line bg-paper p-6" aria-labelledby="rebook-source">
      <h2 id="rebook-source" className="text-lg font-semibold">{copy["rb.source"]}</h2>
      <p className="mt-2">{copy["rb.creator"]}</p>
      <p className="mt-2 text-sm text-ink-muted">{copy["rb.share"]}</p>
      <h3 className="mt-5 text-label font-semibold">{copy["rb.note"]}</h3>
      <p className="mt-2 rounded-md bg-surface p-3 text-sm">{copy["rb.note.value"]}</p>
    </section>
    <section className="rounded-xl border border-line bg-paper p-6" aria-labelledby="rebook-edit">
      <h2 id="rebook-edit" className="text-lg font-semibold">{copy["rb.edit"]}</h2>
      <label className="mt-4 block text-sm font-medium" htmlFor="rebook-quantity">{copy["rb.quantity"]}</label>
      <input id="rebook-quantity" className="mt-1 min-h-11 w-full rounded-md border border-line px-3" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      <label className="mt-4 block text-sm font-medium" htmlFor="rebook-date">{copy["rb.due"]}</label>
      <input id="rebook-date" className="mt-1 min-h-11 w-full rounded-md border border-line px-3" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
      <label className="mt-4 block text-sm font-medium" htmlFor="rebook-amount">{copy["rb.amount"]}</label>
      <input id="rebook-amount" className="mt-1 min-h-11 w-full rounded-md border border-line px-3 font-mono" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
      <div className="mt-4"><p className="text-sm font-medium">{copy["rb.rights"]}</p><p className="mt-1 text-sm text-ink-muted">{copy["rb.rights.value"]}</p></div>
      <p className="mt-4 border-t border-line pt-4 text-sm">{copy["rb.total"]}: <span className="font-mono">{Number.isSafeInteger(cents) && cents >= 0 ? formatCents(cents) : "—"}</span></p>
      {error ? <p className="mt-3 text-sm text-disputed" role="alert">{copy["rb.error"]}</p> : null}
      <Button className="mt-4" onClick={invite}>{copy["rb.review"]}</Button>
    </section>
  </div>;
}

export function CreatorRebookInvitation() {
  const [decision, setDecision] = useState<CreatorDecision>("invited");
  const draft = { quantity: 3, dueDate: "2026-12-19", amountCents: 50000 };
  function decide(next: CreatorDecision) {
    setDecision(next);
  }
  return <div className="mx-auto max-w-2xl">
    <PageHeader title={copy["rb.title"]} />
    <InlineNotice tone="info">{copy["rb.private"]}</InlineNotice>
    <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="invitation-terms">
      <h2 id="invitation-terms" className="text-lg font-semibold">Fresh deal terms</h2>
      <p className="mt-2">{fillCopy(copy["rb.creator.offer"], { quantity: draft.quantity, date: new Date(`${draft.dueDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) })}</p>
      <p className="mt-2 font-mono text-xl">{formatCents(draft.amountCents)} {copy["rb.per.creator"]}</p>
      <p className="mt-2 text-sm text-ink-muted">{copy["rb.rights.value"]}</p>
      <p className="mt-4 text-sm">{copy["rb.fresh"]}</p>
      {decision === "invited" ? <div className="mt-5 flex flex-wrap gap-3"><Button onClick={() => decide("accepted")}>{copy["rb.accept"]}</Button><Button variant="secondary" onClick={() => decide("declined")}>{copy["rb.decline"]}</Button></div> : <p className="mt-5" role="status">{decision === "accepted" ? copy["rb.accepted"] : copy["rb.declined"]}</p>}
    </section>
  </div>;
}
