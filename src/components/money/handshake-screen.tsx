"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/config/brand";
import { fillCopy } from "@/components/copy/fill-copy";
import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { InlineNotice } from "@/components/kit/inline-notice";
import { useOnline } from "@/components/hooks/use-online";
import { formatCents } from "@/components/money/currency";
import { formatDay } from "@/components/offers/format-day";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Skeleton } from "@/components/ui/skeleton";
import type { DisputeInput, MarkPaidInput, StatementRead } from "./contract";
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
  | { state: "error" }
  | { state: "permission" }
  | { state: "expired" };

export type HandshakeHrefs = { statement: string; payment: string; dispute: string; receipt: (receiptId: string) => string };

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

  // Every action's outcome goes through here: the server's fresh state, or a reason in words.
  async function apply(run: () => Promise<ActionOutcome>): Promise<{ ok: boolean }> {
    setNotice(null);
    const outcome = await run();
    if (outcome.ok) {
      setPhase({ state: "ready", data: outcome.data });
      setDisputing(false);
      return { ok: true };
    }
    if (outcome.reason === "expired") setPhase({ state: "expired" });
    else if (outcome.reason === "permission") setPhase({ state: "permission" });
    else if (outcome.reason === "changed") {
      const fresh = await client.load();
      if (fresh.ok) {
        setPhase({ state: "ready", data: fresh.data });
        setNotice(copy["ph.changed"]);
      } else setPhase({ state: "error" });
      return { ok: true };
    }
    return { ok: false };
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
  const creatorName = data.creator_name;

  const payment =
    data.payment === null ? null : (
      <p className="text-body text-ink">
        {fillCopy(copy["ph.sent.detail"], {
          amount: formatCents(data.payment.amount_cents),
          method: copy[`ph.method.${data.payment.method}`],
          reference: data.payment.reference,
        })}
      </p>
    );

  async function acknowledge() {
    if (!current || acking || !online) return;
    setAcking(true);
    setAckFailed(false);
    const result = await apply(() => client.acknowledge(current.version));
    if (!result.ok) setAckFailed(true);
    setAcking(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <Title>{fillCopy(copy["ph.title"], { startup: data.startup_name })}</Title>
        <p className="max-w-prose text-body text-ink-soft">{fillCopy(copy["ph.trust"], { brand: BRAND.name })}</p>
      </header>
      {notice ? <InlineNotice tone="info">{notice}</InlineNotice> : null}

      {screen === "statement" ? (
        <StatementPanel
          role={role}
          data={data}
          paymentHref={hrefs.payment}
          onRevise={(input) => apply(() => client.revise(input))}
        />
      ) : null}

      {screen === "payment" ? (
        <>
          {current ? (
            <section aria-labelledby="statement-total" className="flex items-baseline justify-between gap-4 rounded-xl border border-line bg-surface p-6">
              <h2 id="statement-total" className="text-title-3 font-semibold text-ink">{copy["ph.statement.total"]}</h2>
              <p className="num text-title-1 text-ink">{formatCents(total)}</p>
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
                const result = await apply(() => client.markPaid(input));
                return result.ok ? { ok: true } : { ok: false, reason: "error" };
              }}
            />
          ) : null}

          {role === "creator" && data.status === "statement_issued" ? <InlineNotice tone="info">{copy["ph.creator.waiting"]}</InlineNotice> : null}

          {data.status === "paid_marked" && data.payment ? (
            <section aria-labelledby="paid-heading" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-6">
              <h2 id="paid-heading" className="text-title-2 font-semibold text-ink">
                {role === "founder"
                  ? fillCopy(copy["ph.sent.founder"], { creator: creatorName })
                  : fillCopy(copy["ph.sent.creator"], { startup: data.startup_name, date: day(data.payment.marked_at) })}
              </h2>
              <p className="text-body text-ink">
                {fillCopy(copy["ph.marked"], { marked: formatCents(data.payment.amount_cents), total: formatCents(total) })}
              </p>
              {payment}
              {role === "founder" ? <p className="text-body text-ink-soft">{fillCopy(copy["ph.waiting.founder"], { creator: creatorName })}</p> : null}
              {role === "creator" ? (
                <>
                  {data.respond_by ? <p className="text-body text-ink-soft">{fillCopy(copy["ph.window"], { date: day(data.respond_by) })}</p> : null}
                  {ackFailed ? <InlineNotice tone="error">{copy["ph.action.error"]}</InlineNotice> : null}
                  {!online ? <InlineNotice tone="warn">{copy["ph.offline"]}</InlineNotice> : null}
                  {disputing ? (
                    <DisputeForm
                      onSubmit={async (input: DisputeInput) => apply(() => client.dispute(input))}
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
              {data.receipt_id ? <Link href={hrefs.receipt(data.receipt_id)} className={buttonStyles()}>{copy["ph.receipt"]}</Link> : null}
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
              <Link href={hrefs.dispute} className={buttonStyles()}>{copy["ph.dispute.resolve.cta"]}</Link>
            </section>
          ) : null}
        </>
      ) : null}

      {screen === "dispute" ? (
        data.status === "disputed" ? (
          <DisputePanel role={role} data={data} onResolve={(note) => apply(() => client.resolve(note))} />
        ) : role === "creator" && data.status === "paid_marked" ? (
          <DisputeForm onSubmit={async (input: DisputeInput) => apply(() => client.dispute(input))} />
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
