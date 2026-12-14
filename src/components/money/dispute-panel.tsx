"use client";

import { useState } from "react";
import { BRAND } from "@/config/brand";
import { fillCopy } from "@/components/copy/fill-copy";
import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { useOnline } from "@/components/hooks/use-online";
import { formatUsd } from "@/lib/money";
import { formatDay } from "@/components/offers/format-day";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DISPUTE_NOTE_MAX, type StatementRead } from "./contract";
import { currentVersion } from "./handshake-model";

type Props = {
  role: "founder" | "creator";
  data: StatementRead;
  onResolve?: (note: string) => Promise<{ ok: boolean }>;
};

// A disputed deal. Both sides see what was reported; either records the outcome. The creator's record completes the deal with
// a receipt, the founder's closes it completed, unacknowledged, with none (PRD R9, R26). The platform does not decide who is right.
export function DisputePanel({ role, data, onResolve }: Props) {
  const online = useOnline();
  const [note, setNote] = useState("");
  const [showError, setShowError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const dispute = data.dispute;
  const current = currentVersion(data);
  if (!dispute) return null;
  const invalid = note.trim() === "" || [...note].length > DISPUTE_NOTE_MAX;

  async function submit() {
    if (busy || !online || !onResolve) return;
    if (invalid) {
      setShowError(true);
      return;
    }
    setBusy(true);
    setFailed(false);
    const result = await onResolve(note.trim());
    if (!result.ok) {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <InlineNotice tone="warn">{fillCopy(copy["ph.dispute.notice"], { brand: BRAND.name })}</InlineNotice>
      <section aria-labelledby="dispute-details" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-6">
        <h2 id="dispute-details" className="text-title-2 font-semibold text-ink">{copy["ph.dispute.details"]}</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          {current ? (
            <div>
              <dt className="text-caption text-ink-muted">{copy["ph.statement.total"]}</dt>
              <dd className="mt-1 num text-body text-ink">{formatUsd(current.total_cents)}</dd>
            </div>
          ) : null}
          {data.payment ? (
            <div>
              <dt className="text-caption text-ink-muted">{copy["ph.amount.marked"]}</dt>
              <dd className="mt-1 num text-body text-ink">{formatUsd(data.payment.amount_cents)}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-caption text-ink-muted">{copy["ph.dispute.reason"]}</dt>
            <dd className="mt-1 text-body text-ink">{copy[`ph.dispute.reason.${dispute.reason}`]}</dd>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">{fillCopy(copy["ph.dispute.opened"], { date: formatDay(dispute.opened_at.slice(0, 10)) })}</dt>
            <dd className="mt-1 whitespace-pre-line text-body text-ink">{dispute.note ?? copy["ph.dispute.nonote"]}</dd>
          </div>
        </dl>
      </section>

      {onResolve ? <section aria-labelledby="resolve-title" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-6">
        <h2 id="resolve-title" className="text-title-2 font-semibold text-ink">{copy["ph.dispute.resolve.title"]}</h2>
        <p className="max-w-prose text-body text-ink-soft">{role === "creator" ? copy["ph.dispute.resolve.creator"] : copy["ph.dispute.resolve.founder"]}</p>
        <FormField
          label={copy["ph.dispute.resolve.note"]}
          counter={{ current: [...note].length, max: DISPUTE_NOTE_MAX }}
          error={showError && invalid ? fillCopy(copy["ph.dispute.resolve.err"], { max: DISPUTE_NOTE_MAX }) : undefined}
          disabled={busy}
        >
          {(control) => (
            <Textarea id={control.id} value={note} onChange={(event) => setNote(event.target.value)} invalid={control.invalid} disabled={control.disabled} aria-describedby={control["aria-describedby"]} />
          )}
        </FormField>
        {failed ? <InlineNotice tone="error">{copy["ph.action.error"]}</InlineNotice> : null}
        {!online ? <InlineNotice tone="warn">{copy["ph.offline"]}</InlineNotice> : null}
          <div>
          <Button loading={busy} loadingLabel={copy["ph.dispute.resolve.cta"]} disabled={!online} onClick={submit}>
            {copy["ph.dispute.resolve.cta"]}
          </Button>
        </div>
      </section> : null}
    </div>
  );
}
