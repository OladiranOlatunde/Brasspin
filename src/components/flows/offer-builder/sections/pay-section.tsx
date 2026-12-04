import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { CurrencyInput } from "@/components/kit/currency-input";
import { FormField } from "@/components/kit/form-field";
import { NumberStepper } from "@/components/kit/number-stepper";
import { OFFER_LIMITS } from "../offer-limits";
import { summarisePay } from "../pay-summary";
import { fieldDomId, fieldError, type SectionProps } from "../section-props";

// Flat fee only for now. The bonus ladder, the earnings simulator and measurement setup need the settlement
// engine and a verified source (backend); they are not built here.
export function PaySection(props: SectionProps) {
  const { draft, onChange, onBlur } = props;
  const summary = summarisePay(draft.flatPayCents, draft.slots);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-label text-ink">{copy["ob.pay.mode.flat"]}</p>
      <FormField
        id={fieldDomId("flatPay")}
        label={copy["ob.pay.label"]}
        helper={copy["ob.pay.helper"]}
        error={fieldError(props, "flatPay")}
      >
        {({ id, invalid, disabled, loading, "aria-describedby": describedBy }) => (
          <CurrencyInput
            id={id}
            valueCents={draft.flatPayCents}
            invalid={invalid}
            disabled={disabled}
            loading={loading}
            aria-describedby={describedBy}
            onChange={(flatPayCents) => onChange({ flatPayCents })}
            onBlur={() => onBlur("flatPay")}
          />
        )}
      </FormField>
      <FormField
        id={fieldDomId("slots")}
        label={copy["ob.slots.label"]}
        helper={copy["ob.slots.helper"]}
        error={fieldError(props, "slots")}
      >
        {({ id, invalid, disabled, loading, "aria-describedby": describedBy }) => (
          <NumberStepper
            id={id}
            value={draft.slots}
            min={1}
            max={OFFER_LIMITS.MAX_SLOTS_PER_OFFER}
            invalid={invalid}
            disabled={disabled}
            loading={loading}
            aria-describedby={describedBy}
            decreaseLabel={copy["ob.slots.decrease"]}
            increaseLabel={copy["ob.slots.increase"]}
            onChange={(slots) => onChange({ slots })}
            onBlur={() => onBlur("slots")}
          />
        )}
      </FormField>
      {summary ? (
        <div className="flex flex-col gap-1 rounded-lg bg-sunken p-3">
          <p className="text-body text-ink">{summary.sentence}</p>
          <p className="num text-num text-ink-soft">{summary.total}</p>
          <p className="num text-num text-ink">{summary.maxLine}</p>
          <p className="text-caption text-ink-muted">{summary.timing}</p>
        </div>
      ) : null}
    </div>
  );
}
