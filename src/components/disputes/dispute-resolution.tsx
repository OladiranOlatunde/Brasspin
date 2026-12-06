"use client";

import { useState } from "react";
import { BRAND } from "@/config/brand";
import { InlineNotice } from "@/components/kit/inline-notice";
import { PageHeader } from "@/components/shell/page-header";

type Role = "founder" | "creator";
type Resolution = { destination: "completed" | "completed_unacknowledged"; actor: Role; date: string; reason: string; receiptId: string };

export function DisputeResolution({ role }: { role: Role }) {
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [reason, setReason] = useState("");

  function resolve() {
    if (!reason.trim() || resolution) return;
    setResolution({
      destination: role === "creator" ? "completed" : "completed_unacknowledged",
      actor: role,
      date: "5 December 2026",
      reason: reason.trim(),
      receiptId: "sample-receipt-001",
    });
  }

  return <div className="mx-auto max-w-3xl">
    <PageHeader title="Resolve disputed payment" />
    <InlineNotice tone="info">{BRAND.name} records the outcome. The parties resolve payment directly; {BRAND.name} does not mediate or hold funds.</InlineNotice>
    <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="dispute-details">
      <h2 id="dispute-details" className="text-lg font-semibold">Dispute details</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><dt className="text-sm text-ink-muted">Current status</dt><dd className="mt-1 font-medium">Disputed</dd></div>
        <div><dt className="text-sm text-ink-muted">Statement total</dt><dd className="mt-1 font-mono font-medium">$750.00</dd></div>
        <div><dt className="text-sm text-ink-muted">Marked paid</dt><dd className="mt-1">$750.00 · 3 December 2026</dd></div>
        <div><dt className="text-sm text-ink-muted">Dispute count</dt><dd className="mt-1">1 recorded dispute</dd></div>
      </dl>
      <p className="mt-4 text-sm text-ink-muted">This sample shows the dispute state. The dispute reason and any messages are private; no free-text dispute content is included in a public record.</p>
    </section>

    <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="resolution-heading">
      <h2 id="resolution-heading" className="text-lg font-semibold">Record resolution</h2>
      {resolution ? <>
        <p className="mt-2">Resolution recorded: <strong>{resolution.destination.replaceAll("_", " ")}</strong>.</p>
        <p className="mt-1 text-sm text-ink-muted">{resolution.actor === "creator" ? "Creator confirmed the matter is settled and payment received." : "Founder marked the matter resolved without creator confirmation."}</p>
      </> : <>
        <p className="mt-2 text-sm text-ink-muted">Choose this only after you have resolved the matter directly with the other party.</p>
        <p className="mt-3 rounded-md bg-surface p-3 text-sm">{role === "creator" ? "As creator, you can confirm resolution and receipt. The deal becomes completed." : "As founder, you can record resolution without creator confirmation. The deal becomes completed unacknowledged."}</p>
        <label className="mt-4 block text-sm font-medium" htmlFor="resolution-reason">Resolution note</label>
        <textarea id="resolution-reason" className="mt-1 min-h-24 w-full rounded-md border border-line p-3" value={reason} onChange={(event) => setReason(event.target.value)} required />
        <button className="mt-4 rounded-md bg-ink px-4 py-2 font-medium text-paper disabled:opacity-50" type="button" disabled={!reason.trim()} onClick={resolve}>{role === "creator" ? "Confirm resolution and receipt" : "Mark resolved"}</button>
      </>}
    </section>

    <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="receipt-heading">
      <h2 id="receipt-heading" className="text-lg font-semibold">Resolution receipt</h2>
      {resolution ? <div className="mt-3 rounded-md border border-line p-4">
        <p className="font-medium">Receipt · {resolution.receiptId}</p>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4"><dt>Outcome</dt><dd>{resolution.destination.replaceAll("_", " ")}</dd></div>
          <div className="flex justify-between gap-4"><dt>Recorded by</dt><dd>{resolution.actor}</dd></div>
          <div className="flex justify-between gap-4"><dt>Recorded</dt><dd>{resolution.date}</dd></div>
          <div className="flex justify-between gap-4"><dt>Statement amount</dt><dd>$750.00</dd></div>
          <div className="flex justify-between gap-4"><dt>Dispute count</dt><dd>1 (retained)</dd></div>
        </dl>
        {resolution.destination === "completed_unacknowledged" ? <p className="mt-3 text-sm">Creator confirmation is not recorded. This does not count as a confirmed settlement.</p> : <p className="mt-3 text-sm">Creator confirmed receipt.</p>}
        <p className="mt-3 border-t border-line pt-3 text-xs text-ink-muted">Sample receipt preview. Backend must issue and sign the durable receipt.</p>
      </div> : <p className="mt-2 text-sm text-ink-muted">A resolution receipt is created after an outcome is recorded. It shows the destination state, actor, date, statement amount, and retained dispute count.</p>}
    </section>
  </div>;
}
