"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fillCopy } from "@/components/copy/fill-copy";
import { RECEIPT_COPY as copy } from "@/components/copy/receipts";
import { useOnline } from "@/components/hooks/use-online";
import { Card } from "@/components/kit/card";
import { InlineNotice } from "@/components/kit/inline-notice";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Skeleton } from "@/components/ui/skeleton";
import type { FeedbackQuestion, PrivateReceipt, PublicReceipt, ReceiptData } from "./contract";
import type { ReceiptActions, SharingChange } from "./receipt-api";
import { ReceiptCard } from "./receipt-card";
import { creatorLabel, FEEDBACK_BY_ROLE, shareCardSvg, socialText, type ReceiptScreen, type Role } from "./receipt-model";

type Props = { screen: ReceiptScreen; actions: ReceiptActions; returnPath: string; dealsHref: string };

const link = "inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2";

function Heading({ children }: { children: string }) {
  return (
    <h1 id="receipt-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
      {children}
    </h1>
  );
}

function Message({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Heading>{title}</Heading>
      {body ? <p className="max-w-prose text-body-lg text-ink-soft">{body}</p> : null}
      {children}
    </div>
  );
}

// Share tools: copy link, download the card, post. The absolute address is made at the moment of the press, in the
// browser, so the server and the first client render agree.
function ShareTools({ receipt, path, role }: { receipt: ReceiptData; path: string; role: Role | "public" }) {
  const online = useOnline();
  const [hideAmounts, setHideAmounts] = useState(role === "public");
  const [status, setStatus] = useState<string | null>(null);
  const absolute = () => new URL(path, window.location.origin).toString();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(absolute());
      setStatus(copy["rc.share.link.copied"]);
    } catch {
      setStatus(copy["rc.share.link.failed"]);
    }
  }

  function downloadImage() {
    const style = getComputedStyle(document.documentElement);
    const token = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
    const svg = shareCardSvg(receipt, { paper: token("--paper", "white"), ink: token("--ink", "black"), muted: token("--ink-muted", "gray") }, hideAmounts);
    const href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "receipt-card.svg";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    setStatus(copy["rc.share.image.saved"]);
  }

  function post(kind: "x" | "linkedin") {
    const url = absolute();
    const target =
      kind === "x"
        ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(socialText(role, receipt, url))}`
        : `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    window.open(target, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <label className="flex min-h-11 items-center gap-3 text-body text-ink">
        <input type="checkbox" checked={hideAmounts} onChange={(event) => setHideAmounts(event.target.checked)} className="size-5 accent-brand" />
        {copy["rc.share.hide"]}
      </label>
      <p className="text-caption text-ink-muted">{copy["rc.share.hide.help"]}</p>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => void copyLink()}>{copy["rc.share.copy"]}</Button>
        <Button variant="secondary" onClick={downloadImage}>{copy["rc.share.image"]}</Button>
        <Button variant="secondary" disabled={!online} onClick={() => post("x")}>{copy["rc.share.x"]}</Button>
        <Button variant="secondary" disabled={!online} onClick={() => post("linkedin")}>{copy["rc.share.linkedin"]}</Button>
      </div>
      <p role="status" className="min-h-5 text-caption text-ink-soft">{status}</p>
    </div>
  );
}

function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled: boolean; onChange: (next: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-body text-ink">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="size-5 accent-brand" />
      {label}
    </label>
  );
}

function IssuedReceipt({ initial, actions, dealsHref }: { initial: PrivateReceipt; actions: ReceiptActions; dealsHref: string }) {
  const online = useOnline();
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [answers, setAnswers] = useState<Partial<Record<FeedbackQuestion, "yes" | "no">>>({});
  const role = data.viewer_role;
  const { sharing } = data;
  const mine = FEEDBACK_BY_ROLE[role];

  async function change(next: SharingChange) {
    if (busy || !online) return;
    setBusy(true);
    setNotice(null);
    const result = await actions.setSharing(next);
    if (result.ok) {
      setData(result.data);
      setNotice({ tone: "success", text: copy["rc.toggle.saved"] });
    } else if (result.reason === "forbidden") {
      setNotice({ tone: "error", text: fillCopy(copy["rc.toggle.forbidden"], { party: role === "creator" ? copy["rc.party.founder"] : copy["rc.party.creator"] }) });
    } else {
      setNotice({ tone: "error", text: copy["rc.toggle.error"] });
    }
    setBusy(false);
  }

  async function answer(question: FeedbackQuestion, value: "yes" | "no") {
    if (!online) return;
    const result = await actions.answer(question, value);
    if (result.ok) {
      setAnswers((current) => ({ ...current, [question]: value }));
      setNotice({ tone: "success", text: copy["rc.feedback.saved"] });
    } else {
      setNotice({ tone: "error", text: copy["rc.feedback.error"] });
    }
  }

  const questions = data.feedback.filter((item) => mine.includes(item.question));

  return (
    <div className="flex flex-col gap-5">
      <Heading>{copy["rc.title"]}</Heading>
      <ReceiptCard receipt={data.receipt} showAmountNote={false} headingLevel="h2" />

      <Card>
        <h2 className="text-title-3 font-semibold text-ink">{copy["rc.share.privacy"]}</h2>
        {!online ? <div className="mt-3"><InlineNotice tone="warn">{copy["rc.offline"]}</InlineNotice></div> : null}
        <div className="mt-2 flex flex-col">
          {role === "creator" ? (
            <>
              <Toggle label={copy["rc.share.public"]} checked={sharing.is_public} disabled={busy || !online} onChange={(next) => void change({ is_public: next })} />
              {sharing.is_public ? (
                <Toggle label={copy["rc.share.search"]} checked={sharing.allow_search_engines} disabled={busy || !online} onChange={(next) => void change({ allow_search_engines: next })} />
              ) : null}
            </>
          ) : (
            <Toggle label={copy["rc.visibility.spend"]} checked={sharing.show_spend} disabled={busy || !online} onChange={(next) => void change({ show_spend: next })} />
          )}
        </div>
        <p role={notice?.tone === "error" ? "alert" : "status"} className={`mt-2 min-h-5 text-caption ${notice?.tone === "error" ? "text-disputed" : "text-ink-soft"}`}>{notice?.text}</p>
        <p className="mt-2 text-caption text-ink-muted">
          {sharing.is_public && data.public_path ? fillCopy(copy["rc.public.on"], { path: data.public_path }) : copy["rc.private"]}
        </p>
        {sharing.is_public && data.public_path ? (
          <>
            <h3 className="mt-5 border-t border-line pt-4 text-label font-semibold text-ink">{copy["rc.share.title"]}</h3>
            <ShareTools receipt={data.receipt} path={data.public_path} role={role} />
          </>
        ) : null}
      </Card>

      {questions.length > 0 ? (
        <Card>
          <h2 className="text-title-3 font-semibold text-ink">{copy["rc.feedback.title"]}</h2>
          <p className="mt-2 text-caption text-ink-muted">{copy["rc.feedback.helper"]}</p>
          <ul className="mt-4 flex flex-col gap-4">
            {questions.map((item) => {
              const current = answers[item.question] ?? item.answer;
              return (
                <li key={item.question} className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-body text-ink">{copy[`rc.feedback.${item.question}`]}</span>
                  <div className="flex gap-2">
                    {(["yes", "no"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={current === value}
                        disabled={!online}
                        onClick={() => void answer(item.question, value)}
                        className={`min-h-11 rounded-full border px-4 text-label ${current === value ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink"}`}
                      >
                        {copy[`rc.feedback.${value}`]}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {role === "founder" ? (
        <div className="flex flex-wrap gap-3">
          {data.rebook_path ? (
            <Link className={buttonStyles({ variant: "secondary" })} href={data.rebook_path}>
              {fillCopy(copy["rc.cta.rebook"], { creator: creatorLabel(data.receipt) })}
            </Link>
          ) : null}
          <Link className={buttonStyles({ variant: "secondary" })} href="/founder/results">{copy["rc.cta.results"]}</Link>
        </div>
      ) : null}
      <Link href={dealsHref} className={link}>{copy["rc.none.action"]}</Link>
    </div>
  );
}

function PublicReceiptBody({ data }: { data: PublicReceipt }) {
  const counts = data.feedback_counts;
  return (
    <div className="flex flex-col gap-5">
      <ReceiptCard receipt={data.receipt} showAmountNote headingLevel="h1" />
      <Card>
        <h2 className="text-title-3 font-semibold text-ink">{copy["rc.share.title"]}</h2>
        <ShareTools receipt={data.receipt} path={`/r/${data.receipt.id}`} role="public" />
      </Card>
      {counts ? (
        <Card>
          <h2 className="text-title-3 font-semibold text-ink">{copy["rc.public.feedback"]}</h2>
          <p className="mt-2 text-body text-ink">{fillCopy(copy["rc.public.feedback.count"], { ...counts })}</p>
        </Card>
      ) : null}
    </div>
  );
}

// The receipt in every state. The private receipt (founder or creator) and the public page share one card; what the public
// page shows is exactly what the server put in its reply.
export function ReceiptView({ screen, actions, returnPath, dealsHref }: Props) {
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    document.getElementById("receipt-heading")?.focus();
  }, [screen.state]);

  switch (screen.state) {
    case "loading":
      return (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Heading>{copy["rc.title"]}</Heading>
          <p role="status" className="text-body text-ink-soft">{copy["rc.loading"]}</p>
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-64" />
        </div>
      );
    case "none":
      return (
        <Message title={copy["rc.none.title"]} body={copy[`rc.none.${screen.reason}`]}>
          <Link href={dealsHref} className={buttonStyles({ variant: "secondary" })}>{copy["rc.none.action"]}</Link>
        </Message>
      );
    case "error":
      return (
        <Message title={copy["rc.error.title"]} body={copy["rc.error.body"]}>
          <Button variant="secondary" onClick={() => window.location.reload()}>{copy["rc.error.action"]}</Button>
        </Message>
      );
    case "permission":
      return screen.reason === "signed_out" ? (
        <Message title={copy["rc.permission.signed_out"]}>
          <Link href={`/sign-in?returnTo=${encodeURIComponent(returnPath)}`} className={buttonStyles()}>{copy["rc.permission.signed_out.action"]}</Link>
        </Message>
      ) : (
        <Message title={copy["rc.permission.not_yours"]}>
          <Link href={dealsHref} className={link}>{copy["rc.none.action"]}</Link>
        </Message>
      );
    case "not_found":
      return <Message title={copy["rc.notfound.title"]} body={copy["rc.notfound.body"]} />;
    case "withdrawn":
      return <Message title={copy["rc.withdrawn"]} />;
    case "public":
      return <PublicReceiptBody data={screen.data} />;
    case "issued":
      return <IssuedReceipt initial={screen.data} actions={actions} dealsHref={dealsHref} />;
  }
}
