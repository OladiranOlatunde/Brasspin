"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { INGEST_COPY as copy } from "@/components/copy/ingest";
import { fillCopy } from "@/components/copy/fill-copy";
import { BRAND } from "@/config/brand";
import { useOnline } from "@/components/hooks/use-online";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import { CopyButton } from "@/components/kit/copy-button";
import { InlineNotice } from "@/components/kit/inline-notice";
import type { CheckResult } from "@/components/results/results-api";
import type { IngestStatus, InstallCheck } from "@/components/results/results-contract";
import { buildSnippet, formatStamp } from "@/components/results/results-model";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Skeleton } from "@/components/ui/skeleton";

export type IngestViewState =
  | { state: "loading" }
  | { state: "error" }
  | { state: "denied" }
  | { state: "expired" }
  | { state: "ready"; status: IngestStatus };

export type IngestActions = { check: () => Promise<CheckResult>; retry: () => void };

type CheckPhase = { kind: "idle" } | { kind: "checking" } | { kind: "done"; check: InstallCheck } | { kind: "failed" };

const number = (n: number) => n.toLocaleString("en-US");

// Measurement setup (FES-001 17.10, PRD S-13): the snippet, the check, what was counted and what was turned away.
// "Waiting for the first event" has no fake progress; it says what it is waiting for and offers "Check again".
export function IngestView({ view, actions }: { view: IngestViewState; actions: IngestActions }) {
  const online = useOnline();
  const [phase, setPhase] = useState<CheckPhase>({ kind: "idle" });
  const result = useRef<HTMLDivElement>(null);

  if (view.state === "loading") {
    return (
      <div aria-busy="true" className="mx-auto flex w-full max-w-form flex-col gap-4">
        <PageHeader title={copy["ms.title"]} />
        <p role="status" className="text-body text-ink-soft">{copy["ms.loading"]}</p>
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (view.state === "error") {
    return (
      <div className="mx-auto flex w-full max-w-form flex-col items-start gap-3">
        <PageHeader title={copy["ms.error.title"]} />
        <p className="max-w-prose text-body text-ink-soft">{copy["ms.error.body"]}</p>
        <Button variant="secondary" onClick={actions.retry}>{copy["ms.error.action"]}</Button>
      </div>
    );
  }
  if (view.state === "denied") {
    return (
      <div className="mx-auto flex w-full max-w-form flex-col items-start gap-3">
        <PageHeader title={copy["ms.denied.title"]} />
        <Link href="/sign-in" className={buttonStyles()}>{copy["ms.denied.action"]}</Link>
      </div>
    );
  }
  if (view.state === "expired") {
    return (
      <div className="mx-auto flex w-full max-w-form flex-col items-start gap-3">
        <PageHeader title={copy["ms.check.expired"]} />
        <Button variant="secondary" onClick={actions.retry}>{copy["ms.check.again"]}</Button>
      </div>
    );
  }

  const { status } = view;
  const snippet = buildSnippet(status);
  // A check that saw an event is a stronger, fresher answer than the status the page loaded with.
  const seenNow = phase.kind === "done" && phase.check.seen;
  const effective = seenNow ? "connected" : status.state;
  const firstPing = phase.kind === "done" && phase.check.seen_at ? phase.check.seen_at : status.first_ping_at;

  async function check() {
    if (phase.kind === "checking" || !online) return;
    setPhase({ kind: "checking" });
    try {
      const reply = await actions.check();
      setPhase(reply.ok ? { kind: "done", check: reply.check } : { kind: "failed" });
    } catch {
      setPhase({ kind: "failed" });
    }
    queueMicrotask(() => result.current?.focus());
  }

  return (
    <div className="mx-auto flex w-full max-w-form flex-col gap-6">
      <PageHeader title={copy["ms.title"]} />
      <p className="max-w-prose text-body-lg text-ink-soft">{copy["ms.lead"]}</p>
      {!online ? <InlineNotice tone="warn">{copy["ms.offline"]}</InlineNotice> : null}

      <Card>
        <CardTitle as="h2">{effective === "not_installed" ? fillCopy(copy["ms.not_installed.title"], { brand: BRAND.name }) : effective === "connected" ? copy["ms.connected.title"] : copy["ms.state.waiting"]}</CardTitle>
        <p className="mt-1 text-label text-ink-muted">{copy[`ms.state.${effective}`]}</p>

        {effective === "connected" ? (
          <p className="mt-2 text-body text-ink">
            {firstPing ? fillCopy(copy["ms.connected.first"], { time: formatStamp(firstPing) }) : null}
            {status.last_event_at ? ` ${fillCopy(copy["ms.connected.last"], { time: formatStamp(status.last_event_at) })}` : ""}
          </p>
        ) : (
          <p className="mt-2 max-w-prose text-body text-ink-soft">
            {effective === "not_installed" ? copy["ms.not_installed.body"] : copy["ms.check.waiting"]}
          </p>
        )}

        {effective !== "connected" ? (
          <section aria-labelledby="ms-snippet" className="mt-4 flex flex-col gap-2">
            <h3 id="ms-snippet" className="text-label text-ink">{copy["ms.snippet.label"]}</h3>
            {snippet ? (
              <>
                <pre className="overflow-x-auto rounded-lg border border-line bg-sunken p-3 text-caption text-ink" tabIndex={0} aria-label={copy["ms.snippet.label"]}>
                  <code>{snippet}</code>
                </pre>
                <div><CopyButton text={snippet} label={copy["ms.snippet.copy"]} copiedLabel={copy["ms.snippet.copied"]} variant="secondary" /></div>
                <p className="text-caption text-ink-muted">{copy["ms.snippet.note"]}</p>
              </>
            ) : (
              <InlineNotice tone="warn">{copy["ms.snippet.unavailable"]}</InlineNotice>
            )}
          </section>
        ) : null}

        <section aria-labelledby="ms-domains" className="mt-4">
          <h3 id="ms-domains" className="text-label text-ink">{copy["ms.domains"]}</h3>
          {status.domains.length === 0 ? (
            <p className="mt-1 text-body text-ink-soft">{copy["ms.domains.none"]}</p>
          ) : (
            <ul className="mt-1 flex flex-col gap-1 text-body text-ink">
              {status.domains.map((domain) => <li key={domain}>{domain}</li>)}
            </ul>
          )}
        </section>

        <div className="mt-4 flex flex-col items-start gap-3">
          {effective !== "connected" ? (
            <Button loading={phase.kind === "checking"} loadingLabel={copy["ms.check.checking"]} disabled={!online || snippet === null} onClick={() => void check()}>
              {phase.kind === "idle" ? copy["ms.check.action"] : copy["ms.check.again"]}
            </Button>
          ) : null}
          {/* Stays mounted after a successful check so the answer is announced even though the button goes away. */}
          <div ref={result} tabIndex={-1} aria-live="polite" className="outline-none">
            {phase.kind === "done" && !phase.check.seen ? (
              <InlineNotice tone={phase.check.expired ? "warn" : "info"}>{phase.check.expired ? copy["ms.check.expired"] : copy["ms.check.fail"]}</InlineNotice>
            ) : null}
            {phase.kind === "failed" ? <InlineNotice tone="error">{copy["ms.error.body"]}</InlineNotice> : null}
            {seenNow && firstPing ? <InlineNotice tone="success">{fillCopy(copy["ms.check.seen"], { time: formatStamp(firstPing) })}</InlineNotice> : null}
          </div>
        </div>
      </Card>

      {status.state !== "not_installed" ? (
        <Card>
          <CardTitle as="h2">{copy["ms.counted"]}</CardTitle>
          <p className="mt-1 text-title-2 font-semibold text-ink">{number(status.counted)}</p>
          <h3 className="mt-4 text-label text-ink">{copy["ms.dropped"]}</h3>
          <p className="text-title-2 font-semibold text-ink">{number(status.dropped_total)}</p>
          <p className="text-caption text-ink-muted">{fillCopy(copy["ms.dropped.window"], { days: status.window_days })}</p>
          {status.dropped_total === 0 ? (
            <p className="mt-2 text-body text-ink-soft">{copy["ms.dropped.none"]}</p>
          ) : (
            <>
              <p className="mt-2 max-w-prose text-body text-ink-soft">{copy["ms.dropped.body"]}</p>
              <ul className="mt-2 flex flex-col gap-1 text-body text-ink">
                {status.dropped.filter((row) => row.count > 0).map((row) => (
                  <li key={row.reason} className="flex justify-between gap-4">
                    <span>{copy[`ms.drop.${row.reason}`]}</span>
                    <span className="num">{number(row.count)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      ) : null}
      <p className="text-caption text-ink-muted">{copy["ms.attribution"]}</p>
    </div>
  );
}
