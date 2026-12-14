"use client";

import { useState } from "react";
import { fillCopy } from "@/components/copy/fill-copy";
import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { useOnline } from "@/components/hooks/use-online";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DISPUTE_NOTE_MAX, DISPUTE_REASONS, type DisputeInput, type DisputeReason } from "./contract";
import { noteTooLong } from "./handshake-model";
import type { ActionOutcome } from "./handshake-client";

type Props = {
  onSubmit: (input: DisputeInput) => Promise<ActionOutcome>;
  onCancel?: () => void;
};

// Creator: report a problem with a marked payment. A reason from the three the server knows and a note of up to 300
// characters. Reporting records the problem; the parties settle it directly (founder ruling 11).
export function DisputeForm({ onSubmit, onCancel }: Props) {
  const online = useOnline();
  const [reason, setReason] = useState<DisputeReason | null>(null);
  const [note, setNote] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [serverErrors, setServerErrors] = useState<NonNullable<Extract<ActionOutcome, { ok: false }>['errors']>>([]);
  const [retryAfter, setRetryAfter] = useState<string | null>(null);
  const tooLong = noteTooLong(note);

  async function submit() {
    if (busy || !online) return;
    if (reason === null || tooLong) {
      setShowErrors(true);
      return;
    }
    setBusy(true);
    setFailed(false);
    const result = await onSubmit({ reason, note: note.trim() === "" ? null : note.trim() });
    if (!result.ok) {
      setFailed(true);
      setServerErrors(result.reason === "invalid" ? result.errors ?? [] : []);
      setRetryAfter(result.reason === "rate_limited" ? result.retryAfter ?? null : null);
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="dispute-title" className="flex flex-col gap-4 rounded-xl border border-line bg-sunken p-4">
      <h2 id="dispute-title" className="text-title-2 font-semibold text-ink">{copy["ph.dispute.title"]}</h2>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-label text-ink">{copy["ph.dispute.reason"]}</legend>
        {DISPUTE_REASONS.map((item) => (
          <label key={item} className="flex min-h-11 cursor-pointer items-center gap-3 text-body text-ink">
            <input type="radio" name="dispute-reason" value={item} checked={reason === item} onChange={() => setReason(item)} className="size-5 accent-brand" />
            {copy[`ph.dispute.reason.${item}`]}
          </label>
        ))}
        <div aria-live="polite">
          {showErrors && reason === null ? <p className="text-caption text-disputed">{copy["ph.dispute.err.reason"]}</p> : null}
        </div>
      </fieldset>
      <FormField
        label={copy["ph.dispute.note"]}
        helper={fillCopy(copy["ph.dispute.note.helper"], { max: DISPUTE_NOTE_MAX })}
        error={showErrors && tooLong ? fillCopy(copy["ph.dispute.err.note"], { max: DISPUTE_NOTE_MAX }) : undefined}
        counter={{ current: [...note].length, max: DISPUTE_NOTE_MAX }}
        disabled={busy}
      >
        {(control) => (
          <Textarea
            id={control.id}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>
      {serverErrors.map((error) => <InlineNotice key={`${error.field}-${error.rule ?? ""}`} tone="error">{error.message}</InlineNotice>)}
      {failed && serverErrors.length === 0 && retryAfter === null ? <InlineNotice tone="error">{copy["ph.action.error"]}</InlineNotice> : null}
      {retryAfter !== null ? <InlineNotice tone="warn">{fillCopy(copy["ph.action.rate_limited"], { seconds: retryAfter })}</InlineNotice> : null}
      {!online ? <InlineNotice tone="warn">{copy["ph.offline"]}</InlineNotice> : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="secondary" loading={busy} loadingLabel={copy["ph.dispute.cta"]} disabled={!online} onClick={submit}>
          {copy["ph.dispute.cta"]}
        </Button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">
            {copy["ph.dispute.cancel"]}
          </button>
        ) : null}
      </div>
    </section>
  );
}
