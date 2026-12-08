"use client";

import { useState } from "react";
import { BRAND } from "@/config/brand";
import { InlineNotice } from "@/components/kit/inline-notice";
import { PageHeader } from "@/components/shell/page-header";
import { addCents, formatUsd, parseUsdInput } from "@/lib/money";

type StatementLine = { label: string; detail: string; cents: number };
type StatementVersion = { version: number; issued: string; totalCents: number; lines: StatementLine[]; reason?: string };

const initial: StatementVersion = {
  version: 1,
  issued: "2 December 2026",
  totalCents: 75000,
  lines: [
    { label: "Approved deliverables", detail: "3 of 3 videos · base", cents: 50000 },
    { label: "Verified views bonus", detail: "Highest-viewed deliverable reached 250,000 views", cents: 25000 },
    { label: "Bonus cap applied", detail: "No adjustment", cents: 0 },
  ],
};

export function StatementView({ role }: { role: "founder" | "creator" }) {
  const [versions, setVersions] = useState<StatementVersion[]>([initial]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [reason, setReason] = useState("");
  const [adjustmentInput, setAdjustmentInput] = useState("0.00");
  const adjustment = parseUsdInput(adjustmentInput);
  const current = versions.at(-1) ?? initial;
  const canRevise = role === "founder" && !acknowledged;

  function revise() {
    if (!canRevise || !reason.trim() || adjustment === null) return;
    const lines = [...current.lines, { label: "Founder adjustment", detail: reason.trim(), cents: adjustment }];
    setVersions([...versions, {
      version: current.version + 1,
      issued: "5 December 2026",
      totalCents: addCents(current.totalCents, adjustment),
      lines,
      reason: reason.trim(),
    }]);
    setReason("");
    setAdjustmentInput("0.00");
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Statement for Northwind Notes" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-paper p-4 text-sm">
        <span>Version {current.version} · Issued {current.issued}</span>
        <span className="rounded-full bg-surface px-3 py-1 font-medium">{acknowledged ? "Acknowledged" : "Awaiting creator acknowledgement"}</span>
      </div>
      <InlineNotice tone="info">Sample statement for review. {BRAND.name} records the statement; payment is made directly between the parties.</InlineNotice>
      <section aria-labelledby="statement-lines" className="mt-5 rounded-xl border border-line bg-paper p-6">
        <h2 id="statement-lines" className="mb-5 text-lg font-semibold">Itemised statement</h2>
        <ul className="divide-y divide-line">
          {current.lines.map((line, index) => (
            <li key={`${line.label}-${index}`} className="flex flex-wrap justify-between gap-3 py-4">
              <span><span className="block font-medium">{line.label}</span><span className="text-sm text-ink-muted">{line.detail}</span></span>
              <span className="font-mono tabular-nums">{formatUsd(line.cents)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t border-line pt-5 text-xl font-semibold">
          <span>Total due</span><span className="font-mono tabular-nums">{formatUsd(current.totalCents)}</span>
        </div>
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer font-medium underline">How this was calculated</summary>
          <p className="mt-2 text-ink-muted">Approved deliverables and verified source metrics are used with the offer terms. Sample rule version: settlement-v1.</p>
        </details>
      </section>
      <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="version-history">
        <h2 id="version-history" className="mb-3 text-lg font-semibold">Version history</h2>
        <ol className="space-y-3">
          {versions.map((version) => <li key={version.version} className="rounded-md bg-surface p-3 text-sm">
            <strong>Version {version.version}</strong> · {version.issued} · {formatUsd(version.totalCents)}
            {version.reason ? <p className="mt-1 text-ink-muted">Founder’s reason: {version.reason}</p> : null}
          </li>)}
        </ol>
      </section>
      {role === "founder" ? <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="revise-heading">
        <h2 id="revise-heading" className="text-lg font-semibold">Revise statement</h2>
        {canRevise ? <>
          <p className="mt-1 text-sm text-ink-muted">You can issue a new version until the creator acknowledges. Each version stays in the history.</p>
          <label className="mt-4 block text-sm font-medium" htmlFor="revision-reason">Reason for revision</label>
          <textarea id="revision-reason" className="mt-1 min-h-24 w-full rounded-md border border-line p-3" value={reason} onChange={(event) => setReason(event.target.value)} required />
          <label className="mt-4 block text-sm font-medium" htmlFor="revision-adjustment">Adjustment in dollars</label>
          <input id="revision-adjustment" className="mt-1 w-full rounded-md border border-line p-3" type="number" step="0.01" value={adjustmentInput} onChange={(event) => setAdjustmentInput(event.target.value)} />
          <button className="mt-4 rounded-md bg-ink px-4 py-2 font-medium text-paper disabled:opacity-50" type="button" disabled={!reason.trim() || adjustment === null} onClick={revise}>Issue revised version</button>
        </> : <p className="mt-2 text-sm">The creator has acknowledged this statement. Founder revisions are closed.</p>}
      </section> : <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="ack-heading">
        <h2 id="ack-heading" className="text-lg font-semibold">Creator acknowledgement</h2>
        {acknowledged ? <p className="mt-2">You acknowledged version {current.version}.</p> : <><p className="mt-2 text-sm text-ink-muted">Review this statement, then acknowledge it when it matches your records.</p><button className="mt-4 rounded-md bg-ink px-4 py-2 font-medium text-paper" type="button" onClick={() => setAcknowledged(true)}>Acknowledge statement</button></>}
      </section>}
    </div>
  );
}
