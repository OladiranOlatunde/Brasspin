"use client";

import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/config/brand";
import { fillCopy } from "@/components/copy/fill-copy";
import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { useOnline } from "@/components/hooks/use-online";
import { formatUsd, formatUsdInput } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAYMENT_METHODS, REFERENCE_MAX, type MarkPaidInput, type PaymentMethod } from "./contract";
import { checkMarkPaid, typedBackMatches, type MarkPaidErrors } from "./handshake-model";
import type { ActionOutcome } from "./handshake-client";

type Props = {
  creatorName: string;
  statementTotalCents: number;
  // Resolves true when the server accepted the mark; the parent then shows the new state.
  onSubmit: (input: MarkPaidInput) => Promise<ActionOutcome>;
};

// Founder: record a payment made outside the product (PRD US-11). Two steps. The review step restates the amount against the
// statement total in the one fixed sentence and asks for the amount to be typed back before anything is sent (ruling 2).
// Nothing changes on the server until the second step's button.
export function MarkPaidForm({ creatorName, statementTotalCents, onSubmit }: Props) {
  const online = useOnline();
  const [step, setStep] = useState<"form" | "review">("form");
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [reference, setReference] = useState("");
  const [amountText, setAmountText] = useState(formatUsdInput(statementTotalCents));
  const [paidOutside, setPaidOutside] = useState(false);
  const [errors, setErrors] = useState<MarkPaidErrors>({});
  const [reviewing, setReviewing] = useState<MarkPaidInput | null>(null);
  const [typed, setTyped] = useState("");
  const [typedWrong, setTypedWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [serverErrors, setServerErrors] = useState<NonNullable<Extract<ActionOutcome, { ok: false }>['errors']>>([]);
  const [retryAfter, setRetryAfter] = useState<string | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Focus follows the step, so a screen reader hears where it is. Not on first render.
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    (step === "review" ? reviewHeading : formHeading).current?.focus();
  }, [step]);

  function review() {
    const result = checkMarkPaid({ method, reference, amountText, paidOutside });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setReviewing(result.input);
    setTyped("");
    setTypedWrong(false);
    setFailed(false);
    setServerErrors([]);
    setRetryAfter(null);
    setStep("review");
  }

  async function submit() {
    if (!reviewing || busy || !online) return;
    if (!typedBackMatches(typed, reviewing.amount_cents)) {
      setTypedWrong(true);
      return;
    }
    setBusy(true);
    setFailed(false);
    const result = await onSubmit(reviewing);
    if (!result.ok) {
      setFailed(true);
      setServerErrors(result.reason === "invalid" ? result.errors ?? [] : []);
      setRetryAfter(result.reason === "rate_limited" ? result.retryAfter ?? null : null);
      setBusy(false);
    }
  }

  const fieldError = (field: string) => serverErrors.find((error) => error.field === field)?.message;

  if (step === "review" && reviewing) {
    const marked = formatUsd(reviewing.amount_cents);
    return (
      <section aria-labelledby="mark-review" className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6">
        <h2 id="mark-review" ref={reviewHeading} tabIndex={-1} className="text-title-2 font-semibold text-ink">
          {copy["ph.review.title"]}
        </h2>
        <p className="text-body-lg text-ink">{fillCopy(copy["ph.marked"], { marked, total: formatUsd(statementTotalCents) })}</p>
        <p className="text-body text-ink-soft">{copy["ph.review.note"]}</p>
        <FormField
          label={copy["ph.review.type"]}
          error={typedWrong ? fillCopy(copy["ph.review.match"], { marked }) : undefined}
          disabled={busy}
        >
          {(control) => (
            <Input
              id={control.id}
              inputMode="decimal"
              autoComplete="off"
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
                setTypedWrong(false);
              }}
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
          <Button loading={busy} loadingLabel={copy["ph.review.submit"]} disabled={!online} onClick={submit}>
            {copy["ph.review.submit"]}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setStep("form")}>
            {copy["ph.review.back"]}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="mark-heading" className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6">
      <h2 id="mark-heading" ref={formHeading} tabIndex={-1} className="text-title-2 font-semibold text-ink">
        {copy["ph.mark.title"]}
      </h2>
      <p className="text-body text-ink-soft">{fillCopy(copy["ph.mark.helper"], { creator: creatorName, brand: BRAND.name })}</p>
      {errors.reference || errors.amount || errors.confirm ? <InlineNotice tone="error">{copy["ph.err.form"]}</InlineNotice> : null}
      <FormField label={copy["ph.method"]}>
        {(control) => (
          <select
            id={control.id}
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
            className="min-h-11 w-full rounded-lg border border-field-edge bg-surface px-3 text-body text-ink"
          >
            {PAYMENT_METHODS.map((item) => (
              <option key={item} value={item}>
                {copy[`ph.method.${item}`]}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField
        label={copy["ph.reference"]}
        helper={fillCopy(copy["ph.reference.help"], { max: REFERENCE_MAX })}
          error={errors.reference ? fillCopy(copy["ph.err.reference"], { max: REFERENCE_MAX }) : fieldError("reference")}
      >
        {(control) => (
          <Input
            id={control.id}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            invalid={control.invalid}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>
      <FormField label={copy["ph.currency"]} error={errors.amount ? copy["ph.err.amount"] : fieldError("amount_cents")}>
        {(control) => (
          <Input
            id={control.id}
            inputMode="decimal"
            autoComplete="off"
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            invalid={control.invalid}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>
      <label htmlFor="paid-outside" className="flex min-h-11 cursor-pointer items-start gap-3 text-body text-ink">
        <input id="paid-outside" type="checkbox" checked={paidOutside} onChange={(event) => setPaidOutside(event.target.checked)} className="mt-1 size-5 shrink-0 accent-brand" />
        {fillCopy(copy["ph.confirm.external"], { creator: creatorName, brand: BRAND.name })}
      </label>
      <div>
        <Button onClick={review}>{copy["ph.review"]}</Button>
      </div>
    </section>
  );
}
