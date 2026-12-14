"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/config/brand";
import { fillCopy } from "@/components/copy/fill-copy";
import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { InlineNotice } from "@/components/kit/inline-notice";
import { useOnline } from "@/components/hooks/use-online";
import { formatDay } from "@/components/offers/format-day";
import { formatUsd } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Skeleton } from "@/components/ui/skeleton";
import type { DisputeInput, MarkPaidInput, ReviseInput, StatementRead } from "./contract";
import { DisputeForm } from "./dispute-form";
import { DisputePanel } from "./dispute-panel";
import type { ActionOutcome, HandshakeClient } from "./handshake-client";
import { currentVersion } from "./handshake-model";
import { HelpLine } from "./help-line";
import { MarkPaidForm } from "./mark-paid-form";
import { StatementPanel } from "./statement-panel";

export type HandshakeRole = "founder" | "creator";
export type HandshakeScreenName = "statement" | "payment" | "dispute";

// What the page knows before the screen has data. "empty" is not here: a deal with no statement yet is data with no versions.
export type HandshakeView =
  | { state: "loading" }
  | { state: "ready"; data: StatementRead }
  | { state: "rate_limited"; retryAfter?: string }
  | { state: "error" }
  | { state: "permission" }
  | { state: "expired" };

export type HandshakeHrefs = { statement: string; payment: string; dispute: string; receipt: () => string };

type Props = {
  role: HandshakeRole;
  screen: HandshakeScreenName;
  view: HandshakeView;
  client: HandshakeClient;
  hrefs: HandshakeHrefs;
  // The sign-in address for an ended session.
  signInHref?: string;
  onRetry?: () => void;
};

const day = (iso: string) => formatDay(iso.slice(0, 10));

function Title({ children }: { children: string }) {
  return (
    <h1 id="handshake-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
      {children}
    </h1>
  );
}

// The statement, mark-paid, acknowledge and dispute screens for one deal, built against the contract in contract.ts through an
// injected client. The server's answer to every action replaces what is on screen; the screen never works out a state itself.
export function HandshakeScreen({ role, screen, view, client, hrefs, signInHref = "/sign-in", onRetry }: Props) {
  const online = useOnline();
  const [phase, setPhase] = useState<HandshakeView>(view);
  const [notice, setNotice] = useState<string | null>(null);
  const [disputing, setDisputing] = useState(false);
  const [acking, setAcking] = useState(false);
  const [ackFailed, setAckFailed] = useState(false);
  const [receiptState, setReceiptState] = useState<"none" | "checking" | "available" | "absent" | "error">("none");
  const [receiptAttempt, setReceiptAttempt] = useState(0);
  const moved = useRef(false);

  useEffect(() => setPhase(view), [view]);

  // After the deal's state changes the heading takes focus, so a screen reader announces the new screen.
  const status = phase.state === "ready" ? phase.data.status : null;
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    document.getElementById("handshake-heading")?.focus();
  }, [status, phase.state]);

  useEffect(() => {
    if (status !== "completed") {
      setReceiptState("none");
      return;
    }
    let active = true;
    setReceiptState("checking");
    client.hasReceipt().then((result) => {
      if (active) setReceiptState(result === "available" ? "available" : result === "none" ? "absent" : "error");
    });
    return () => { active = false; };
  }, [client, status, receiptAttempt]);

  // Every action's outcome goes through here: server state replaces local state; refusals keep their input and show a reason.
  async function applyOutcome(outcome: ActionOutcome): Promise<boolean> {
    setNotice(null);
    if (outcome.ok) {
      setPhase({ state: "ready", data: outcome.data });
      setDisputing(false);
      return true;
    }
    if (outcome.reason === "expired") setPhase({ state: "expired" });
    else if (outcome.reason === "permission") setPhase({ state: "permission" });
    else if (outcome.reason === "changed") {
      const fresh = await client.load();
      if (fresh.ok) {
        setPhase({ state: "ready", data: fresh.data });
        setNotice(copy["ph.changed"]);
      } else if (fresh.reason === "permission") setPhase({ state: "permission" });
      else if (fresh.reason === "expired") setPhase({ state: "expired" });
      else setPhase({ state: "error" });
      return false;
    } else if (outcome.reason === "rate_limited") {
      const seconds = outcome.retryAfter && /^\d+$/.test(outcome.retryAfter) ? outcome.retryAfter : null;
      setNotice(seconds ? fillCopy(copy["ph.action.rate_limited"], { seconds }) : copy["ph.action.rate_limited.generic"]);
    } else if (outcome.reason === "invalid") {
      setNotice(copy["ph.action.invalid"]);
    }
    return false;
  }

  async function apply(run: () => Promise<ActionOutcome>): Promise<{ ok: boolean }> {
    return { ok: await applyOutcome(await run()) };
  }

  if (phase.state === "loading") {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Title>{fillCopy(copy["ph.title"], { startup: "…" })}</Title>
        <p role="status" className="text-body text-ink-soft">{copy["ph.loading"]}</p>
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (phase.state === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Title>{copy["ph.error.title"]}</Title>
        <p className="max-w-prose text-body-lg text-ink-soft">{copy["ph.error.body"]}</p>
        {onRetry ? <Button variant="secondary" onClick={onRetry}>{copy["ph.error.action"]}</Button> : null}
        <HelpLine />
      </div>
    );
  }

  if (phase.state === "rate_limited") {
    const seconds = phase.retryAfter && /^\d+$/.test(phase.retryAfter) ? phase.retryAfter : null;
    return (
      <div className="flex flex-col items-start gap-3">
        <Title>{copy["ph.error.title"]}</Title>
        <InlineNotice tone="warn">{seconds ? fillCopy(copy["ph.load.rate_limited"], { seconds }) : copy["ph.load.rate_limited.generic"]}</InlineNotice>
        {onRetry ? <Button variant="secondary" onClick={onRetry}>{copy["ph.error.action"]}</Button> : null}
        <HelpLine />
      </div>
    );
  }

  if (phase.state === "permission") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Title>{copy["ph.permission.title"]}</Title>
        <p className="max-w-prose text-body-lg text-ink-soft">{copy["ph.permission.body"]}</p>
        <HelpLine />
      </div>
    );
  }

  if (phase.state === "expired") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Title>{copy["ph.expired.title"]}</Title>
        <p className="max-w-prose text-body-lg text-ink-soft">{copy["ph.expired.body"]}</p>
        <Link href={signInHref} className={buttonStyles()}>{copy["ph.expired.action"]}</Link>
      </div>
    );
  }

  const data = phase.data;
  const current = currentVersion(data);
  const total = current?.total_cents ?? 0;
  const creatorName = data.creator_name ?? "the creator";
  const revise = client.revise;
  const onRevise = revise ? (input: ReviseInput) => apply(() => revise(input)) : undefined;

  const payment =
    !data.payment ? null : (
      <p className="text-body text-ink">
        {data.payment.reference
          ? fillCopy(copy["ph.sent.detail"], { amount: formatUsd(data.payment.amount_cents), method: copy[`ph.method.${data.payment.method}`], reference: data.payment.reference })
          : fillCopy(copy["ph.sent.detail.no-reference"], { amount: formatUsd(data.payment.amount_cents), method: copy[`ph.method.${data.payment.method}`] })}
      </p>
    );

  async function acknowledge() {
    if (acking || !online) return;
    setAcking(true);
    setAckFailed(false);
    const result = await apply(() => client.acknowledge());
    if (!result.ok) setAckFailed(true);
    setAcking(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <Title>{data.startup_name ? fillCopy(copy["ph.title"], { startup: data.startup_name }) : copy["ph.title.generic"]}</Title>
        <p className="max-w-prose text-body text-ink-soft">{fillCopy(copy["ph.trust"], { brand: BRAND.name })}</p>
      </header>
      {notice ? <InlineNotice tone="info">{notice}</InlineNotice> : null}

      {screen === "statement" ? (
        <StatementPanel
          role={role}
          data={data}
          paymentHref={hrefs.payment}
          onRevise={onRevise}
        />
      ) : null}

      {screen === "payment" ? (
        <>
          {current ? (
            <section aria-labelledby="statement-total" className="flex items-baseline justify-between gap-4 rounded-xl border border-line bg-surface p-6">
              <h2 id="statement-total" className="text-title-3 font-semibold text-ink">{copy["ph.statement.total"]}</h2>
              <p className="num text-title-1 text-ink">{formatUsd(total)}</p>
            </section>
          ) : (
            <section aria-labelledby="no-statement" className="rounded-xl border border-line bg-surface p-6">
              <h2 id="no-statement" className="text-title-2 font-semibold text-ink">{copy["ph.statement.empty.title"]}</h2>
              <p className="mt-2 max-w-prose text-body text-ink-soft">{copy["ph.statement.empty.body"]}</p>
            </section>
          )}

          {current && role === "founder" && data.status === "statement_issued" ? (
            <MarkPaidForm
              creatorName={creatorName}
              statementTotalCents={total}
              onSubmit={async (input: MarkPaidInput) => {
                const result = await client.markPaid(input);
                await applyOutcome(result);
                return result;
              }}
            />
          ) : null}

          {role === "creator" && data.status === "statement_issued" ? <InlineNotice tone="info">{copy["ph.creator.waiting"]}</InlineNotice> : null}

          {data.status === "paid_marked" ? (
            <section aria-labelledby="paid-heading" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-6">
              <h2 id="paid-heading" className="text-title-2 font-semibold text-ink">
                {role === "founder"
                  ? fillCopy(copy["ph.sent.founder"], { creator: creatorName })
                  : data.payment?.marked_at && data.startup_name
                    ? fillCopy(copy["ph.sent.creator"], { startup: data.startup_name, date: day(data.payment.marked_at) })
                    : copy["ph.sent.creator.generic"]}
              </h2>
              {data.payment && current ? <p className="text-body text-ink">{fillCopy(copy["ph.marked"], { marked: formatUsd(data.payment.amount_cents), total: formatUsd(data.payment.statement_total_cents ?? total) })}</p> : null}
              {payment}
              {role === "founder" ? <p className="text-body text-ink-soft">{fillCopy(copy["ph.waiting.founder"], { creator: creatorName })}</p> : null}
              {role === "creator" ? (
                <>
                  {data.respond_by ? <p className="text-body text-ink-soft">{fillCopy(copy["ph.window"], { date: day(data.respond_by) })}</p> : null}
                  {ackFailed ? <InlineNotice tone="error">{copy["ph.action.error"]}</InlineNotice> : null}
                  {!online ? <InlineNotice tone="warn">{copy["ph.offline"]}</InlineNotice> : null}
                  {disputing ? (
                    <DisputeForm
                      onSubmit={async (input: DisputeInput) => { const outcome = await client.dispute(input); await applyOutcome(outcome); return outcome; }}
                      onCancel={() => setDisputing(false)}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-4">
                      <Button loading={acking} loadingLabel={copy["ph.cta.creator"]} disabled={!online} onClick={acknowledge}>
                        {copy["ph.cta.creator"]}
                      </Button>
                      <Button variant="secondary" disabled={acking} onClick={() => setDisputing(true)}>
                        {copy["ph.problem"]}
                      </Button>
                    </div>
                  )}
                </>
              ) : null}
            </section>
          ) : null}

          {data.status === "completed" ? (
            <section className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface p-6">
              <InlineNotice tone="success">{copy["ph.settled"]}</InlineNotice>
              {payment}
              {receiptState === "available" ? <Link href={hrefs.receipt()} className={buttonStyles()}>{copy["ph.receipt"]}</Link> : null}
              {receiptState === "checking" ? <p role="status" className="text-body text-ink-soft">{copy["ph.receipt.checking"]}</p> : null}
              {receiptState === "absent" ? <p className="text-body text-ink-soft">{copy["ph.receipt.unavailable"]}</p> : null}
              {receiptState === "error" ? <div className="flex flex-col items-start gap-3"><InlineNotice tone="error">{copy["ph.receipt.error"]}</InlineNotice><Button variant="secondary" onClick={() => setReceiptAttempt((count) => count + 1)}>{copy["ph.error.action"]}</Button></div> : null}
            </section>
          ) : null}

          {data.status === "completed_unacknowledged" ? (
            <section className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface p-6">
              <InlineNotice tone="info">{copy["ph.unacknowledged"]}</InlineNotice>
              {payment}
            </section>
          ) : null}

          {data.status === "disputed" ? (
            <section className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface p-6">
              <InlineNotice tone="warn">{fillCopy(copy["ph.dispute.notice"], { brand: BRAND.name })}</InlineNotice>
              {client.resolve ? <Link href={hrefs.dispute} className={buttonStyles()}>{copy["ph.dispute.resolve.cta"]}</Link> : null}
            </section>
          ) : null}
        </>
      ) : null}

      {screen === "dispute" ? (
        data.status === "disputed" ? (
          data.dispute ? <DisputePanel role={role} data={data} onResolve={client.resolve ? (note) => apply(() => client.resolve?.(note) ?? Promise.resolve({ ok: false, reason: "error" })) : undefined} /> : <InlineNotice tone="warn">{fillCopy(copy["ph.dispute.notice"], { brand: BRAND.name })}</InlineNotice>
        ) : role === "creator" && data.status === "paid_marked" ? (
          <DisputeForm onSubmit={async (input: DisputeInput) => { const outcome = await client.dispute(input); await applyOutcome(outcome); return outcome; }} />
        ) : (
          <section className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface p-6">
            <InlineNotice tone="info">{data.status === "completed_unacknowledged" ? copy["ph.unacknowledged"] : copy["ph.statement.empty.body"]}</InlineNotice>
            <Link href={hrefs.payment} className={buttonStyles({ variant: "secondary" })}>{copy["ph.statement.pay.link"]}</Link>
          </section>
        )
      ) : null}

      <HelpLine />
    </div>
  );
}
