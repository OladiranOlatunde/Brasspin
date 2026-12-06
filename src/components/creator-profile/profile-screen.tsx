"use client";

import { useState } from "react";
import { addCents, divideCentsRounded, formatUsd } from "@/lib/money";
import { fillCopy } from "@/components/copy/fill-copy";
import { CREATOR_PROFILE_COPY as copy } from "@/components/copy/creator-profile";
import { Card } from "@/components/kit/card";
import { InlineNotice } from "@/components/kit/inline-notice";
import { PageHeader } from "@/components/shell/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const platforms = ["YouTube", "TikTok", "Instagram", "X", "LinkedIn", "Newsletter", "Other"];
const formats = ["Video", "Short video", "Post", "Newsletter", "Podcast", "Livestream"];
const sampleReceipts = [
  { startup: "Northwind Notes", signups: 12, spendCents: 30000 },
  { startup: "Tidepool Analytics", signups: 8, spendCents: 24000 },
  { startup: "Lumen Forms", signups: 21, spendCents: 42000 },
];

function levelFor(receipts: number) {
  if (receipts >= 15) return "Trusted";
  if (receipts >= 5) return "Proven";
  if (receipts >= 1) return "Verified finisher";
  return null;
}

function ProofPreview() {
  const level = levelFor(sampleReceipts.length);
  const signups = sampleReceipts.reduce((sum, item) => sum + item.signups, 0);
  const spend = sampleReceipts.reduce((sum, item) => addCents(sum, item.spendCents), 0);
  const average = divideCentsRounded(spend, signups);
  return <section aria-labelledby="proof-title" className="flex flex-col gap-4">
    <h2 id="proof-title" className="text-title-2 font-semibold">{copy["cp.public.title"]}</h2>
    <InlineNotice tone="info">{copy["cp.public.sample"]}</InlineNotice>
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="text-lg font-semibold">Mei Tanaka</h3><p className="text-sm text-ink-muted">Instagram · @meitanaka · self-reported</p></div>
        {level ? <span className="rounded-full bg-sunken px-3 py-1 text-sm font-medium">{fillCopy(copy["cp.public.level"], { level })}</span> : null}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <p>{fillCopy(copy["cp.public.receipts"], { n: sampleReceipts.length })}</p>
        <p>{fillCopy(copy["cp.public.signups"], { n: signups })}</p>
      </div>
      {sampleReceipts.length >= 3 ? <p className="mt-4 border-t border-line pt-4 text-sm">{copy["cp.public.average"]}: <strong className="font-mono">{formatUsd(average)}</strong></p> : <p className="mt-4 text-sm text-ink-muted">{copy["cp.public.no.average"]}</p>}
    </Card>
    <ul className="grid gap-3 sm:grid-cols-3">
      {sampleReceipts.map((receipt, index) => <li key={receipt.startup} className="rounded-lg border border-line bg-paper p-4 text-sm">
        <p className="font-medium">{fillCopy(copy["cp.public.receipt"], { n: index + 1, startup: receipt.startup })}</p>
        <p className="mt-2 text-ink-muted">{receipt.signups} verified signups</p>
      </li>)}
    </ul>
  </section>;
}

export function CreatorProfileScreen() {
  const [platform, setPlatform] = useState(platforms[0]);
  const [handle, setHandle] = useState("");
  const [selectedFormats, setSelectedFormats] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const formatCount = selectedFormats.length;

  function toggleFormat(format: string) {
    setSelectedFormats((current) => current.includes(format) ? current.filter((item) => item !== format) : current.length < 3 ? [...current, format] : current);
    setSaved(false);
  }

  return <div className="mx-auto max-w-3xl flex flex-col gap-8">
    <PageHeader title={copy["cp.title"]} />
    <section aria-labelledby="profile-fields" className="rounded-xl border border-line bg-paper p-6">
      <h2 id="profile-fields" className="text-title-2 font-semibold">Quick setup</h2>
      <p className="mt-2 text-sm text-ink-muted">Two questions, then you can browse and apply.</p>
      <label className="mt-5 block text-sm font-medium" htmlFor="creator-platform">{copy["cp.platform.label"]}</label>
      <select id="creator-platform" className="mt-1 min-h-11 w-full rounded-md border border-line bg-paper px-3" value={platform} onChange={(event) => { setPlatform(event.target.value); setSaved(false); }}>
        {platforms.map((item) => <option key={item}>{item}</option>)}
      </select>
      <label className="mt-4 block text-sm font-medium" htmlFor="creator-handle">{copy["cp.handle.label"]}</label>
      <p className="mt-1 text-sm text-ink-muted">{copy["cp.handle.helper"]}</p>
      <Input id="creator-handle" className="mt-2" value={handle} onChange={(event) => { setHandle(event.target.value); setSaved(false); }} placeholder={copy["cp.handle.input"]} />
      <fieldset className="mt-5">
        <legend className="font-medium">{copy["cp.formats.label"]}</legend>
        <p className="mt-1 text-sm text-ink-muted">{copy["cp.formats.helper"]} ({formatCount}/3)</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {formats.map((format) => <button key={format} type="button" aria-pressed={selectedFormats.includes(format)} onClick={() => toggleFormat(format)} className={`min-h-11 rounded-full border px-4 ${selectedFormats.includes(format) ? "border-ink bg-ink text-paper" : "border-line bg-paper"}`}>{format}</button>)}
        </div>
      </fieldset>
      <Button className="mt-5" onClick={() => { setSubmitted(true); setSaved(handle.trim().length > 0 && formatCount >= 1 && formatCount <= 3); }}>{copy["cp.save"]}</Button>
      {submitted && !handle.trim() ? <p className="mt-3 text-sm text-disputed" role="alert">{copy["cp.error.handle"]}</p> : null}
      {submitted && formatCount === 0 ? <p className="mt-3 text-sm text-disputed" role="alert">{copy["cp.error.formats"]}</p> : null}
      {saved ? <p className="mt-3 text-sm" role="status">{copy["cp.saved"]}</p> : null}
    </section>
    <ProofPreview />
  </div>;
}

export function PublicCreatorProfile({ handle }: { handle: string }) {
  if (handle !== "mei-tanaka") return <main id="main" className="mx-auto max-w-2xl py-16"><h1 className="text-title-1 font-semibold">Creator profile</h1><p className="mt-3 text-ink-muted">{copy["cp.public.private"]}</p></main>;
  return <main id="main" className="mx-auto max-w-3xl py-10"><h1 className="mb-6 text-title-1 font-semibold">Mei Tanaka</h1><ProofPreview /></main>;
}
