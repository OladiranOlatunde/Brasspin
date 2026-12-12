"use client";

import Link from "next/link";
import { useState } from "react";
import { fillCopy } from "@/components/copy/fill-copy";
import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { useOnline } from "@/components/hooks/use-online";
import { formatUsd } from "@/lib/money";
import { formatDay } from "@/components/offers/format-day";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { REVISION_REASON_MAX, type ReviseInput, type StatementRead } from "./contract";
import { canRevise, checkRevision, currentVersion, needsAcknowledgement } from "./handshake-model";

type Props = {
  role: "founder" | "creator";
  data: StatementRead;
  paymentHref: string;
  onRevise?: (input: ReviseInput) => Promise<{ ok: boolean }>;
};

const day = (iso: string) => formatDay(iso.slice(0, 10));

// The statement both parties see (PRD US-10): itemised lines, one total, every version in the history. The creator
// acknowledges the newest version; the founder can revise until then (R14, no cap on versions).
export function StatementPanel({ role, data, paymentHref, onRevise }: Props) {
  const online = useOnline();
  const current = currentVersion(data);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reason, setReason] = useState("");
  const [adjustment, setAdjustment] = useState("0.00");
  const [showErrors, setShowErrors] = useState(false);

  if (current === null) {
    return (
      <section aria-labelledby="statement-empty" className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-6">
        <h2 id="statement-empty" className="text-title-2 font-semibold text-ink">{copy["ph.statement.empty.title"]}</h2>
        <p className="max-w-prose text-body text-ink-soft">{copy["ph.statement.empty.body"]}</p>
      </section>
    );
  }

  const acknowledged = data.acknowledged_version === current.version;
  const mustAcknowledge = role === "creator" && needsAcknowledgement(data);
  const newVersionForCreator = mustAcknowledge && current.version > 1;

  async function run(action: () => Promise<{ ok: boolean }>) {
    if (busy || !online) return;
    setBusy(true);
    setFailed(false);
    const result = await action();
    if (!result.ok) setFailed(true);
    setBusy(false);
  }

  async function revise() {
    const checked = checkRevision(reason, adjustment);
    if (!checked.ok) {
      setShowErrors(true);
      return;
    }
    if (!onRevise) return;
    await run(async () => {
      const result = await onRevise({ reason: checked.reason, adjustment_cents: checked.adjustment_cents });
      if (result.ok) {
        setReason("");
        setAdjustment("0.00");
        setShowErrors(false);
      }
      return result;
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4 text-body text-ink">
        <span>{fillCopy(copy["ph.statement.version"], { version: current.version, date: day(current.issued_at) })}</span>
        <span className="rounded-full bg-sunken px-3 py-1 text-label">
          {data.status === "completed" || data.status === "completed_unacknowledged" ? copy["ph.statement.status.complete"] : acknowledged ? copy["ph.statement.status.acknowledged"] : copy["ph.statement.status.awaiting"]}
        </span>
      </div>

      {newVersionForCreator ? <InlineNotice tone="info">{copy["ph.statement.new_version"]}</InlineNotice> : null}

      <section aria-labelledby="statement-lines" className="rounded-xl border border-line bg-surface p-6">
        <h2 id="statement-lines" className="mb-4 text-title-2 font-semibold text-ink">{copy["ph.statement.lines"]}</h2>
        <ul className="divide-y divide-line">
          {current.lines.map((line, index) => (
            <li key={`${line.code}-${index}`} className="flex flex-wrap justify-between gap-3 py-3">
              <span className="text-body text-ink">{line.label}</span>
              <span className="num text-body text-ink">{formatUsd(line.cents)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t border-line pt-4 text-title-2 font-semibold text-ink">
          <span>{copy["ph.statement.total"]}</span>
          <span className="num">{formatUsd(current.total_cents)}</span>
        </div>
      </section>

      <section aria-labelledby="statement-history" className="rounded-xl border border-line bg-surface p-6">
        <h2 id="statement-history" className="mb-3 text-title-2 font-semibold text-ink">{copy["ph.statement.history"]}</h2>
        <ol className="flex flex-col gap-3">
          {data.versions.map((version) => (
            <li key={version.version} className="rounded-md bg-sunken p-3 text-body text-ink">
              {fillCopy(copy["ph.statement.history.item"], { version: version.version, date: day(version.issued_at), total: formatUsd(version.total_cents) })}
              {(version.reason ?? version.revision_reason) ? <p className="mt-1 text-ink-soft">{fillCopy(copy["ph.statement.reason"], { reason: version.reason ?? version.revision_reason ?? "" })}</p> : null}
            </li>
          ))}
        </ol>
      </section>

      {failed ? <InlineNotice tone="error">{copy["ph.action.error"]}</InlineNotice> : null}
      {!online ? <InlineNotice tone="warn">{copy["ph.offline"]}</InlineNotice> : null}

      {role === "creator" && data.status !== "completed" && data.status !== "completed_unacknowledged" ? (
        <section aria-labelledby="ack-heading" className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface p-6">
          <h2 id="ack-heading" className="text-title-2 font-semibold text-ink">{copy["ph.statement.ack.title"]}</h2>
          <p className="max-w-prose text-body text-ink-soft">{copy["ph.statement.ack.body"]}</p>
          {!mustAcknowledge ? (
            <p className="text-body text-ink">{fillCopy(copy["ph.statement.ack.done"], { version: current.version })}</p>
          ) : data.status === "paid_marked" ? (
            <Link href={paymentHref} className={buttonStyles()}>{copy["ph.statement.ack.cta"]}</Link>
          ) : (
            <p className="text-body text-ink">{copy["ph.statement.ack.pending"]}</p>
          )}
        </section>
      ) : role === "founder" && onRevise ? (
        <section aria-labelledby="revise-heading" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-6">
          <h2 id="revise-heading" className="text-title-2 font-semibold text-ink">{copy["ph.statement.revise.title"]}</h2>
          {canRevise(data) ? (
            <>
              <p className="max-w-prose text-body text-ink-soft">{copy["ph.statement.revise.body"]}</p>
              <FormField
                label={copy["ph.statement.revise.reason"]}
                counter={{ current: [...reason].length, max: REVISION_REASON_MAX }}
                error={showErrors && !checkRevision(reason, adjustment).ok ? fillCopy(copy["ph.statement.revise.err"], { max: REVISION_REASON_MAX }) : undefined}
                disabled={busy}
              >
                {(control) => (
                  <Textarea id={control.id} value={reason} onChange={(event) => setReason(event.target.value)} invalid={control.invalid} disabled={control.disabled} aria-describedby={control["aria-describedby"]} />
                )}
              </FormField>
              <FormField label={copy["ph.statement.revise.adjustment"]} disabled={busy}>
                {(control) => (
                  <Input id={control.id} inputMode="decimal" autoComplete="off" value={adjustment} onChange={(event) => setAdjustment(event.target.value)} disabled={control.disabled} aria-describedby={control["aria-describedby"]} />
                )}
              </FormField>
              <div>
                <Button variant="secondary" loading={busy} loadingLabel={copy["ph.statement.revise.cta"]} disabled={!online} onClick={revise}>
                  {copy["ph.statement.revise.cta"]}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-body text-ink">{copy["ph.statement.revise.closed"]}</p>
          )}
        </section>
      ) : null}

      {role === "founder" && data.status === "statement_issued" ? (
        <Link href={paymentHref} className={buttonStyles({ className: "self-start" })}>
          {copy["ph.statement.pay.link"]}
        </Link>
      ) : null}
    </div>
  );
}
