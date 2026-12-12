"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RESULTS_COPY as copy } from "@/components/copy/results";
import { fillCopy } from "@/components/copy/fill-copy";
import { useOnline } from "@/components/hooks/use-online";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import { EmptyState } from "@/components/kit/empty-state";
import { InlineNotice } from "@/components/kit/inline-notice";
import { Money } from "@/components/kit/money";
import { formatDay } from "@/components/offers/format-day";
import { MoneyText } from "@/components/pricing/money-text";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Skeleton } from "@/components/ui/skeleton";
import { LEVELS, type CreatorRow, type Results, type Stage } from "./results-contract";
import { sourceKind, stageOf, stepRates, viewsDisplay } from "./results-model";
import type { ResultsClient } from "./results-api";

export type ResultsViewState =
  | { state: "loading" }
  | { state: "error" }
  | { state: "denied" }
  | { state: "expired" }
  | { state: "ready"; results: Results };

export type ResultsActions = {
  markWinner: ResultsClient["markWinner"];
  retry: () => void;
};

const number = (n: number) => n.toLocaleString("en-US");

function sourceLine(stage: Stage): string {
  const kind = sourceKind(stage.source, stage.verified);
  if (kind === "link_page") return copy["res.source.link_page"];
  if (kind === "reported") return stage.source === "creator_reported" ? copy["res.source.reported"] : copy["res.source.unverified"];
  return copy[`res.source.${stage.source as "youtube_api" | "pixel" | "server_event" | "stripe"}`];
}

// Whether the stage's number may be called a platform count. Views and engagement are platform numbers only from a
// verified source; a creator's own figure says so in the words next to it.
function stageCount(stage: Stage): string {
  const kind = sourceKind(stage.source, stage.verified);
  const n = number(stage.count);
  switch (stage.level) {
    case "content":
      return fillCopy(copy[kind === "verified" ? "res.count.content" : "res.count.content.reported"], { n });
    case "engagement":
      return fillCopy(copy[kind === "verified" ? "res.count.engagement" : "res.count.engagement.reported"], { n });
    case "traffic":
      return fillCopy(copy["res.count.traffic"], { n });
    case "acquisition":
      return fillCopy(copy["res.count.acquisition"], { n });
    case "commercial":
      return fillCopy(copy["res.count.commercial"], { n });
  }
}

function Heading({ children }: { children: string }) {
  return <PageHeader title={children} />;
}

// The founder's results (FES-001 17.6, S-29). One answer first: what each signup cost. Every figure says where it came
// from. "Verified" is said only for a source the platform can check; link-page figures are lower bounds.
export function ResultsView({ view, actions, startupName = "" }: { view: ResultsViewState; actions: ResultsActions; startupName?: string }) {
  const online = useOnline();

  if (view.state === "loading") {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <Heading>{fillCopy(copy["res.title"], { startup: startupName }).trim()}</Heading>
        <div aria-busy="true" className="flex flex-col gap-4">
          <p role="status" className="text-body text-ink-soft">{copy["res.loading"]}</p>
          <Skeleton className="h-32" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }
  if (view.state === "error") {
    return (
      <div className="mx-auto max-w-6xl">
        <Heading>{copy["res.error.title"]}</Heading>
        <p className="mb-4 max-w-prose text-body text-ink-soft">{copy["res.error.body"]}</p>
        <Button variant="secondary" onClick={actions.retry}>{copy["res.error.action"]}</Button>
      </div>
    );
  }
  if (view.state === "denied") {
    return (
      <div className="mx-auto max-w-6xl">
        <Heading>{copy["res.denied.title"]}</Heading>
        <Link href="/sign-in" className={buttonStyles()}>{copy["res.denied.action"]}</Link>
      </div>
    );
  }
  if (view.state === "expired") {
    return (
      <div className="mx-auto max-w-6xl">
        <Heading>{copy["res.expired.title"]}</Heading>
        <p className="max-w-prose text-body text-ink-soft">{copy["res.expired.body"]}</p>
      </div>
    );
  }
  return <Ready results={view.results} actions={actions} online={online} />;
}

function Ready({ results, actions, online }: { results: Results; actions: ResultsActions; online: boolean }) {
  const [winnerId, setWinnerId] = useState<string | null>(results.winner_creator_id);
  const [notes, setNotes] = useState(results.winner_notes ?? "");
  const [saving, setSaving] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const title = fillCopy(copy["res.title"], { startup: results.startup_name });

  if (results.state === "measuring") {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <Heading>{title}</Heading>
        <EmptyState
          title={copy["res.empty.title"]}
          body={`${copy["res.empty.body"]}${results.first_email_on ? ` ${fillCopy(copy["res.empty.email"], { date: formatDay(results.first_email_on) })}` : ""}`}
          action={<Link href="/founder/offers" className={buttonStyles()}>{copy["res.empty.action"]}</Link>}
        />
      </div>
    );
  }

  async function mark(row: CreatorRow) {
    // The marked button stays enabled (pressed, not disabled) so keyboard focus is not dropped when it is pressed.
    if (saving || !online || row.creator_id === winnerId) return;
    setSaving(row.creator_id);
    setFailed(false);
    try {
      const result = await actions.markWinner(row.creator_id, notes.trim() === "" ? null : notes.trim());
      if (!alive.current) return;
      if (result.ok) setWinnerId(result.results.winner_creator_id);
      else setFailed(true);
    } catch {
      if (alive.current) setFailed(true);
    }
    if (alive.current) setSaving(null);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const rates = stepRates(results);
  const winner = results.creators.find((row) => row.creator_id === winnerId) ?? null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <Heading>{title}</Heading>
      {!online ? <InlineNotice tone="warn">{copy["res.offline"]}</InlineNotice> : null}

      <Card>
        <CardTitle as="h2">{copy["res.cost"]}</CardTitle>
        {results.cost_per_signup_cents === null ? (
          <p className="mt-2 text-body text-ink-soft">{copy["res.cost.none"]}</p>
        ) : (
          <>
            <p className="mt-2"><Money cents={results.cost_per_signup_cents} size="xl" /></p>
            <p className="mt-2 text-caption text-ink-muted">
              {fillCopy(copy["res.cost.basis"], { n: number(results.cost_basis_signups) })}
              {results.provisional ? ` ${copy["res.cost.provisional"]}` : ""}
            </p>
          </>
        )}
      </Card>

      <section aria-labelledby="funnel-heading">
        <h2 id="funnel-heading" className="mb-3 text-title-2 font-semibold text-ink">{copy["res.levels"]}</h2>
        <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {LEVELS.map((level, index) => {
            const stage = stageOf(results, level);
            return (
              <li key={level}>
                <Card>
                  <p className="text-caption text-ink-muted">{index + 1} · {copy[`res.level.${level}`]}</p>
                  {stage ? (
                    <>
                      <p className="mt-2 text-title-3 font-semibold text-ink">{stageCount(stage)}</p>
                      {level === "commercial" && stage.net_revenue_cents != null ? (
                        <p className="mt-1 text-body text-ink-soft">
                          <MoneyText template={copy["res.count.commercial.revenue"]} moneys={{ revenue: stage.net_revenue_cents }} />
                        </p>
                      ) : null}
                      <dl className="mt-3 flex flex-col gap-1 text-body">
                        <div className="flex justify-between gap-4"><dt className="text-ink-muted">{copy["res.source"]}</dt><dd>{sourceLine(stage)}</dd></div>
                        <div className="flex justify-between gap-4"><dt className="text-ink-muted">{copy["res.lower"]}</dt><dd>{stage.lower_bound ? copy["res.yes"] : copy["res.no"]}</dd></div>
                        {rates[level] ? <div className="flex justify-between gap-4"><dt className="text-ink-muted">{copy["res.rate"]}</dt><dd>{rates[level]}</dd></div> : null}
                      </dl>
                    </>
                  ) : (
                    <p className="mt-2 text-body text-ink-soft">{copy["res.count.none"]}</p>
                  )}
                </Card>
              </li>
            );
          })}
          <li>
            <Card>
              <p className="text-caption text-ink-muted">6 · {copy["res.level.repeatability"]}</p>
              <p className="mt-2 text-title-3 font-semibold text-ink">{winner ? `${winner.name} · ${copy["res.winner.marked"]}` : copy["res.winner.none"]}</p>
              <p className="mt-2 text-caption text-ink-muted">{copy["res.record"]}</p>
            </Card>
          </li>
        </ol>
        <p className="mt-3 text-caption text-ink-muted">{copy["res.attribution"]}</p>
        <Link href="/founder/measurement" className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">{copy["res.measure.link"]}</Link>
      </section>

      <Card>
        <CardTitle as="h2">{copy["res.leak.title"]}</CardTitle>
        <p className="mt-2 text-body text-ink">
          {results.leak
            ? fillCopy(copy["res.leak.body"], { from: copy[`res.leak.stage.${results.leak.from}`], to: copy[`res.leak.stage.${results.leak.to}`] })
            : copy["res.leak.none"]}
        </p>
        {results.leak ? <p className="mt-1 text-caption text-ink-muted">{copy["res.leak.note"]}</p> : null}
      </Card>
      <p className="text-caption text-ink-muted">{copy["res.halo"]}</p>

      <section aria-labelledby="compare-heading">
        <h2 id="compare-heading" className="mb-3 text-title-2 font-semibold text-ink">{copy["res.compare"]}</h2>
        {failed ? <div className="mb-3"><InlineNotice tone="error">{copy["res.winner.error"]}</InlineNotice></div> : null}
        <div role="region" aria-labelledby="compare-heading" tabIndex={0} className="overflow-x-auto rounded-xl border border-line bg-paper">
          <table className="w-full min-w-max text-left text-body">
            <caption className="sr-only">{copy["res.table.caption"]}</caption>
            <thead>
              <tr className="border-b border-line">
                {(["creator", "angle", "format", "views", "clicks", "signups", "customers", "cost", "action"] as const).map((key) => (
                  <th key={key} scope="col" className="p-3 font-medium">{copy[`res.table.${key}`]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.creators.map((row) => {
                const views = viewsDisplay(row);
                const isWinner = winnerId === row.creator_id;
                return (
                  <tr key={row.creator_id} className="border-b border-line last:border-0">
                    <th scope="row" className="p-3 font-medium">{row.name}</th>
                    <td className="p-3">{row.angle ?? copy["res.table.none"]}</td>
                    <td className="p-3">{row.format ?? copy["res.table.none"]}</td>
                    <td className="p-3">
                      {views.value === null ? copy["res.table.none"] : fillCopy(copy[views.kind === "verified" ? "res.views.verified" : "res.views.reported"], { n: number(views.value) })}
                    </td>
                    <td className="p-3">{number(row.clicks)}</td>
                    <td className="p-3">{number(row.signups)}</td>
                    <td className="p-3">{number(row.customers)}</td>
                    <td className="p-3">{row.cost_per_customer_cents === null ? copy["res.table.none"] : <Money cents={row.cost_per_customer_cents} />}</td>
                    <td className="p-3">
                      <Button
                        variant="secondary"
                        loading={saving === row.creator_id}
                        loadingLabel={copy["res.winner.saving"]}
                        disabled={!online}
                        aria-pressed={isWinner}
                        onClick={() => void mark(row)}
                      >
                        {isWinner ? copy["res.winner.marked"] : copy["res.winner"]}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Card>
        <CardTitle as="h2">{copy["res.level.repeatability"]}</CardTitle>
        <p className="mt-2 text-body text-ink-soft">{copy["res.usage"]}</p>
        <label className="mt-4 block text-label text-ink" htmlFor="founder-notes">{copy["res.notes"]}</label>
        <textarea
          id="founder-notes"
          maxLength={500}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="mt-1 min-h-24 w-full rounded-md border border-field-edge bg-surface p-3 text-body text-ink"
        />
        <p className="mt-1 text-right text-caption text-ink-muted">{notes.length}/500</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => void copyLink()}>{copy["res.copy"]}</Button>
          <Link className={buttonStyles()} href="/founder/offers">{copy["res.new"]}</Link>
          {winner ? (
            <Link className={buttonStyles({ variant: "secondary" })} href={`/founder/deals/${encodeURIComponent(winner.deal_id)}/rebook`}>
              {fillCopy(copy["res.rebook"], { creator: winner.name })}
            </Link>
          ) : null}
        </div>
        {copied ? <p className="mt-2 text-body text-ink" role="status">{copy["res.copied"]}</p> : null}
      </Card>
    </div>
  );
}
