"use client";

import Link from "next/link";
import { useState } from "react";
import { RESULTS_COPY as copy } from "@/components/copy/results";
import { InlineNotice } from "@/components/kit/inline-notice";
import { formatCents } from "@/components/money/currency";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";

const stages = [
  { id: "content", label: copy["res.level.content"], count: copy["res.stage.content.count"], value: 30000, source: copy["res.stage.source.content"], lowerBound: false },
  { id: "engagement", label: copy["res.level.engagement"], count: copy["res.stage.engagement.count"], value: 1300, source: copy["res.stage.source.engagement"], lowerBound: false },
  { id: "traffic", label: copy["res.level.traffic"], count: copy["res.stage.traffic.count"], value: 50, source: copy["res.stage.source.traffic"], lowerBound: true },
  { id: "acquisition", label: copy["res.level.acquisition"], count: copy["res.stage.acquisition.count"], value: 64, source: copy["res.stage.source.acquisition"], lowerBound: false },
  { id: "commercial", label: copy["res.level.commercial"], count: copy["res.stage.commercial.count"], value: 3, source: copy["res.stage.source.commercial"], lowerBound: false },
] as const;
const comparison = [
  { creator: "Mei Tanaka", angle: "Meeting notes demo", format: "Video", views: 30000, clicks: 500, signups: 64, customers: 3, costCents: 468 },
  { creator: "Jordan Lee", angle: "Action list walkthrough", format: "Short video", views: 18000, clicks: 410, signups: 42, customers: 2, costCents: 0 },
  { creator: "Sam Okafor", angle: "Team workflow story", format: "Newsletter", views: 9500, clicks: 210, signups: 27, customers: 1, costCents: 0 },
];
function stepRate(current: number, previous: number) {
  if (current < 50 || previous < 50) return null;
  // Whole tenths of a percent, by integer maths; no float formatting.
  const tenths = Math.round((current * 1000) / previous);
  return `${Math.trunc(tenths / 10)}.${tenths % 10}%`;
}

export function ResultsScreen() {
  const [winner, setWinner] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [copied, setCopied] = useState(false);
  const costPerSignup = Math.floor(30000 / 64);
  async function copyLink() {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); }
    catch { setCopied(false); }
  }

  return <div className="mx-auto flex max-w-6xl flex-col gap-6">
    <PageHeader title={copy["res.title"]} />
    <InlineNotice tone="info">{copy["res.sample"]}</InlineNotice>
    <section className="rounded-xl border border-line bg-paper p-6" aria-labelledby="cost-heading">
      <h2 id="cost-heading" className="text-label text-ink-muted">{copy["res.cost"]}</h2>
      <p className="mt-2 font-mono text-4xl font-medium">{formatCents(costPerSignup)}</p>
      <p className="mt-2 text-sm text-ink-muted">{copy["res.range"]} · Lower-bound source labels appear below.</p>
    </section>
    <section aria-labelledby="funnel-heading">
      <h2 id="funnel-heading" className="mb-3 text-title-2 font-semibold">{copy["res.levels"]}</h2>
      <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {stages.map((stage, index) => <li key={stage.id} className="rounded-xl border border-line bg-paper p-5">
          <p className="text-sm text-ink-muted">{index + 1} · {stage.label}</p><p className="mt-2 text-lg font-semibold">{stage.count}</p>
          <dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between gap-4"><dt>{copy["res.source"]}</dt><dd>{stage.source}</dd></div><div className="flex justify-between gap-4"><dt>{copy["res.lower"]}</dt><dd>{stage.lowerBound ? copy["res.yes"] : copy["res.no"]}</dd></div>
            {index > 0 && stage.id !== "commercial" ? <div className="flex justify-between gap-4"><dt>{copy["res.rate"]}</dt><dd>{stepRate(stage.value, stages[index - 1]?.value ?? 0) ?? "—"}</dd></div> : null}</dl>
        </li>)}
        <li className="rounded-xl border border-line bg-paper p-5"><p className="text-sm text-ink-muted">6 · {copy["res.level.repeatability"]}</p><p className="mt-2 text-lg font-semibold">{winner ? `${winner} · ${copy["res.winner.marked"]}` : copy["res.none"]}</p><p className="mt-2 text-sm text-ink-muted">{copy["res.record"]}</p></li>
      </ol>
    </section>
    <section className="rounded-xl border border-line bg-paper p-5" aria-labelledby="leak-heading"><h2 id="leak-heading" className="text-lg font-semibold">{copy["res.leak.title"]}</h2><p className="mt-2">{copy["res.leak.body"]}</p><p className="mt-1 text-sm text-ink-muted">{copy["res.leak.suggestion"]}</p></section>
    <p className="text-sm text-ink-muted">{copy["res.halo"]}</p>
    <section aria-labelledby="compare-heading"><h2 id="compare-heading" className="mb-3 text-title-2 font-semibold">{copy["res.compare"]}</h2><div className="overflow-x-auto rounded-xl border border-line bg-paper"><table className="w-full min-w-max text-left text-sm"><thead><tr className="border-b border-line">{[copy["res.table.creator"], copy["res.table.angle"], copy["res.table.format"], copy["res.table.views"], copy["res.table.clicks"], copy["res.table.signups"], copy["res.table.customers"], copy["res.table.cost"], copy["res.table.action"]].map((label) => <th key={label} className="p-3 font-medium">{label}</th>)}</tr></thead><tbody>{comparison.map((row) => <tr key={row.creator} className="border-b border-line last:border-0"><td className="p-3">{row.creator}</td><td className="p-3">{row.angle}</td><td className="p-3">{row.format}</td><td className="p-3">{row.views.toLocaleString()}</td><td className="p-3">{row.clicks}</td><td className="p-3">{row.signups}</td><td className="p-3">{row.customers}</td><td className="p-3 font-mono">{row.customers >= 3 ? formatCents(row.costCents) : "—"}</td><td className="p-3"><Button variant="secondary" onClick={() => setWinner(row.creator)}>{winner === row.creator ? copy["res.winner.marked"] : copy["res.winner"]}</Button></td></tr>)}</tbody></table></div></section>
    <section className="rounded-xl border border-line bg-paper p-5" aria-labelledby="repeatability-heading"><h2 id="repeatability-heading" className="text-lg font-semibold">Repeatability</h2><p className="mt-2 text-sm text-ink-muted">{copy["res.usage"]}</p><label className="mt-4 block text-sm font-medium" htmlFor="founder-notes">{copy["res.notes"]}</label><textarea id="founder-notes" maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 min-h-24 w-full rounded-md border border-line p-3" /><p className="mt-1 text-right text-xs text-ink-muted">{notes.length}/500</p><div className="mt-4 flex flex-wrap gap-3"><Button variant="secondary" onClick={() => void copyLink()}>{copy["res.copy"]}</Button><Link className="inline-flex min-h-11 items-center rounded-lg bg-primary px-6 text-label text-on-primary" href="/founder/offers">{copy["res.new"]}</Link><Link className="inline-flex min-h-11 items-center rounded-lg border border-line px-6 text-label" href="/founder/deals/sample/rebook">{copy["res.rebook"]}</Link></div>{copied ? <p className="mt-2 text-sm" role="status">{copy["res.copied"]}</p> : null}</section>
  </div>;
}
