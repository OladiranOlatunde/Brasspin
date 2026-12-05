"use client";

import Link from "next/link";
import { useState } from "react";
import { fillCopy } from "@/components/copy/fill-copy";
import { RECEIPT_COPY as copy } from "@/components/copy/receipts";
import { BRAND } from "@/config/brand";
import { InlineNotice } from "@/components/kit/inline-notice";
import { formatCents } from "@/components/money/currency";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";

type Role = "founder" | "creator";
type Props = { role: Role; isPublic?: boolean; published?: boolean; spendVisible?: boolean };

function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export function ReceiptView({ role, isPublic = false, published = false, spendVisible = false }: Props) {
  const [showOnProfile, setShowOnProfile] = useState(false);
  const [allowSpend, setAllowSpend] = useState(spendVisible);
  const [hideAmounts, setHideAmounts] = useState(isPublic);
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [feedback, setFeedback] = useState<Record<string, "yes" | "no" | null>>({});
  const publicPath = `/r/sample-receipt${showOnProfile || isPublic && published ? `?sample=public${allowSpend || spendVisible ? "&spend=visible" : ""}` : ""}`;
  const publicUrl = publicPath;
  const visiblePublicly = isPublic ? published : showOnProfile;
  const publicAmount = isPublic ? spendVisible : allowSpend;
  const showAmountOnPage = !isPublic || publicAmount;
  const socialText = role === "creator" ? copy["rc.share.post.creator"] : copy["rc.share.post.founder"];
  const postText = fillCopy(socialText, { url: publicUrl, brand: BRAND.name });

  async function copyLink() {
    try { await navigator.clipboard.writeText(new URL(publicPath, window.location.origin).toString()); setCopied(true); }
    catch { setCopied(false); }
  }

  function downloadImage() {
    const amountText = !hideAmounts && (!isPublic || publicAmount) ? formatCents(75000) : "";
    // A downloaded image cannot use CSS, so it takes the current design tokens (--paper, --ink, --ink-muted) at download time.
    const rootStyle = getComputedStyle(document.documentElement);
    const token = (name: string, fallback: string) => rootStyle.getPropertyValue(name).trim() || fallback;
    const paper = token("--paper", "white");
    const ink = token("--ink", "black");
    const muted = token("--ink-muted", "gray");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" rx="24" fill="${paper}"/><text x="72" y="96" font-family="sans-serif" font-size="24" fill="${muted}">${escapeXml(BRAND.name)} · ${escapeXml(copy["rc.title"])}</text><text x="72" y="190" font-family="sans-serif" font-size="52" font-weight="700" fill="${ink}">Northwind Notes</text><text x="72" y="250" font-family="sans-serif" font-size="28" fill="${ink}">Mei Tanaka · 3 approved videos</text><text x="72" y="340" font-family="sans-serif" font-size="25" fill="${ink}">64 verified signups · source: server event</text><text x="72" y="430" font-family="sans-serif" font-size="40" font-weight="700" fill="${ink}">${escapeXml(amountText)}</text><text x="72" y="560" font-family="sans-serif" font-size="20" fill="${muted}">${escapeXml(copy["rc.confirmed"])}</text></svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = "receipt-card.svg";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    setDownloaded(true);
  }

  if (isPublic && !published) return <main id="main" className="mx-auto max-w-2xl py-16"><PageHeader title={copy["rc.title"]} /><p className="mt-3 text-ink-muted">{copy["rc.private"]}</p></main>;

  return <div className="mx-auto max-w-3xl py-10">
    <InlineNotice tone="info">{copy["rc.sample"]}</InlineNotice>
    <PageHeader title={copy["rc.title"]} />
    <article className="rounded-2xl border border-line bg-paper p-6 sm:p-8" aria-labelledby="receipt-offer">
      <header className="border-b border-line pb-5">
        <p className="text-sm text-ink-muted">{copy["rc.offer"]}</p>
        <h2 id="receipt-offer" className="mt-1 text-title-2 font-semibold">{copy["rc.offer.title"]}</h2>
        <p className="mt-3 text-sm">{copy["rc.creator"]}: Mei Tanaka · {copy["rc.founder"]}: Northwind Notes</p>
        <p className="mt-1 text-sm text-ink-muted">{copy["rc.deal.completed"]}</p>
      </header>
      <section className="py-5" aria-labelledby="receipt-deliverables">
        <h3 id="receipt-deliverables" className="text-label font-semibold">{copy["rc.deliverables"]}</h3>
        <p className="mt-2">{copy["rc.deliverable.sample"]}</p>
      </section>
      <section className="border-t border-line py-5" aria-labelledby="receipt-results">
        <h3 id="receipt-results" className="text-label font-semibold">{copy["rc.results"]}</h3>
        <dl className="mt-3 space-y-3">
          <div className="flex justify-between gap-4"><dt>{copy["rc.views"]}</dt><dd>{copy["rc.views.count"]} <span className="text-sm text-ink-muted">· {copy["rc.source.youtube"]}</span></dd></div>
          <div className="flex justify-between gap-4"><dt>{copy["rc.clicks"]}</dt><dd>{copy["rc.clicks.count"]} <span className="text-sm text-ink-muted">· {copy["rc.source.link"]}</span></dd></div>
          <div className="flex justify-between gap-4"><dt>{copy["rc.signups"]}</dt><dd>{copy["rc.signups.count"]} <span className="text-sm text-ink-muted">· {copy["rc.source.server"]}</span></dd></div>
          <div className="flex justify-between gap-4"><dt>{copy["rc.customers"]}</dt><dd>{copy["rc.customers.count"]} <span className="text-sm text-ink-muted">· {copy["rc.source.payment"]}</span></dd></div>
          <div className="flex justify-between gap-4"><dt>{copy["rc.revenue"]}</dt><dd>{copy["rc.revenue.count"]} <span className="text-sm text-ink-muted">· {copy["rc.source.payment"]}</span></dd></div>
        </dl>
        <p className="mt-4 text-sm text-ink-muted">{copy["rc.attrib"]}</p>
      </section>
      <section className="border-t border-line py-5" aria-labelledby="receipt-payment">
        <h3 id="receipt-payment" className="text-label font-semibold">{copy["rc.payment.record"]}</h3>
        <p className="mt-3">{copy["rc.paid.date"]}</p>
        <p className="mt-1 text-sm text-ink-muted">{copy["rc.timeliness"]}</p>
        {showAmountOnPage ? <p className="mt-4 flex justify-between border-t border-line pt-4 text-lg font-semibold"><span>{copy["rc.amount"]}</span><span className="font-mono">{formatCents(75000)}</span></p> : <p className="mt-4 text-sm">{copy["rc.amount.private"]}</p>}
      </section>
      <footer className="border-t border-line pt-5 text-sm">
        <p className="font-medium">{copy["rc.confirmed"]}</p>
        <p className="mt-2 font-mono text-xs text-ink-muted">{copy["rc.hash"]}</p>
        <p className="mt-2 text-ink-muted">{copy["rc.limit"]}</p>
        <p className="mt-3 text-xs text-ink-muted">{fillCopy(copy["rc.footer"], { brand: BRAND.name })}</p>
      </footer>
    </article>

    <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="receipt-privacy">
      <h2 id="receipt-privacy" className="text-lg font-semibold">{copy["rc.share.privacy"]}</h2>
      {role === "creator" && !isPublic ? <label className="mt-4 flex min-h-11 items-center gap-3"><input type="checkbox" checked={showOnProfile} onChange={(event) => setShowOnProfile(event.target.checked)} className="size-5 accent-brand" />{copy["rc.share.public"]}</label> : role === "founder" && !isPublic ? <label className="mt-4 flex min-h-11 items-center gap-3"><input type="checkbox" checked={allowSpend} onChange={(event) => setAllowSpend(event.target.checked)} className="size-5 accent-brand" />{copy["rc.visibility.spend"]}</label> : null}
      <label className="mt-3 flex min-h-11 items-center gap-3"><input type="checkbox" checked={hideAmounts} onChange={(event) => setHideAmounts(event.target.checked)} className="size-5 accent-brand" />{copy["rc.share.hide"]}</label>
      <p className="mt-1 text-sm text-ink-muted">{copy["rc.share.hide.help"]}</p>
      {(showOnProfile || allowSpend) ? <p role="status" className="mt-2 text-sm">{copy["rc.toggle.saved"]}</p> : null}
      <details className="mt-5 border-t border-line pt-4"><summary className="cursor-pointer font-medium">{copy["rc.share.title"]}</summary>
        <div className="mt-4 flex flex-wrap gap-3"><Button variant="secondary" onClick={() => void copyLink()}>{copy["rc.share.copy"]}</Button><Button variant="secondary" onClick={downloadImage}>{copy["rc.share.image"]}</Button><a className="inline-flex min-h-11 items-center rounded-lg border border-line px-5" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(postText)}`} target="_blank" rel="noreferrer">{copy["rc.share.x"]}</a><a className="inline-flex min-h-11 items-center rounded-lg border border-line px-5" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(publicPath)}`} target="_blank" rel="noreferrer">{copy["rc.share.linkedin"]}</a></div>
        <p className="mt-3 text-sm text-ink-muted">{visiblePublicly ? copy["rc.preview.enabled"] : copy["rc.private"]}</p>
        {copied ? <p className="mt-2 text-sm" role="status">{copy["rc.share.link.copied"]}</p> : null}{downloaded ? <p className="mt-2 text-sm" role="status">{copy["rc.share.image.saved"]}</p> : null}
      </details>
    </section>
    {isPublic ? <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="receipt-feedback-counts"><h2 id="receipt-feedback-counts" className="text-lg font-semibold">{copy["rc.public.feedback"]}</h2><p className="mt-3">{copy["rc.feedback.count.founder"]}</p></section> : null}
    {!isPublic ? <section className="mt-5 rounded-xl border border-line bg-paper p-6" aria-labelledby="receipt-feedback">
      <h2 id="receipt-feedback" className="text-lg font-semibold">{copy["rc.feedback.title"]}</h2>
      <p className="mt-2 text-sm text-ink-muted">{copy["rc.feedback.helper"]}</p>
      <ul className="mt-4 space-y-4">{(role === "founder" ? [{ id: "delivered", label: copy["rc.feedback.delivered"] }, { id: "easy", label: copy["rc.feedback.easy"] }, { id: "rebook", label: copy["rc.feedback.rebook"] }] : [{ id: "paid", label: copy["rc.feedback.paid"] }, { id: "clear", label: copy["rc.feedback.clear"] }, { id: "again", label: copy["rc.feedback.again"] }]).map(({ id, label }) => <li key={id} className="flex flex-wrap items-center justify-between gap-3"><span>{label}</span><div className="flex gap-2">{(["yes", "no"] as const).map((answer) => <button key={answer} type="button" aria-pressed={feedback[id] === answer} onClick={() => setFeedback((current) => ({ ...current, [id]: answer }))} className={`min-h-11 rounded-full border px-4 ${feedback[id] === answer ? "border-ink bg-ink text-paper" : "border-line bg-paper"}`}>{copy[`rc.feedback.${answer}`]}</button>)}</div></li>)}</ul>
      {Object.values(feedback).some(Boolean) ? <p className="mt-3 text-sm" role="status">{copy["rc.feedback.saved"]}</p> : null}
    </section> : null}
    {role === "founder" ? <div className="mt-5 flex flex-wrap gap-3"><Link className="inline-flex min-h-11 items-center rounded-lg border border-line px-5" href="/founder/deals/sample/rebook">{copy["rc.cta.rebook"]}</Link><Link className="inline-flex min-h-11 items-center rounded-lg border border-line px-5" href="/founder/results">{copy["rc.cta.results"]}</Link></div> : null}
  </div>;
}
