import type { FormEvent } from "react";
import { APPLY_COPY as copy, type ApplyCopyKey } from "@/components/copy/apply";
import { fillCopy } from "@/components/copy/fill-copy";
import { ChoiceCards, type ChoiceOption } from "@/components/kit/choice-cards";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import type { OfferView } from "@/components/offers/offer-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  BRAND_DEAL_BUCKETS,
  PRODUCT_USES,
  type ApplyDraft,
  type ApplyField,
  type BrandDealBucket,
  type ProductUse,
} from "./apply-draft";
import { APPLY_LIMITS } from "./apply-limits";
import type { ApplyErrors } from "./apply-validation";
import { TermsCard } from "./terms-card";

export const APPLY_FIELD_IDS: Record<ApplyField, string> = {
  angle: "apply-angle",
  productUse: "apply-use",
  link: "apply-link",
  terms: "apply-terms",
};

export type ApplyNotice = { tone: "error" | "warn"; key: ApplyCopyKey };

export type ApplyFormProps = {
  offer: OfferView;
  draft: ApplyDraft;
  errors: ApplyErrors;
  onChange: (patch: Partial<ApplyDraft>) => void;
  onBlur: (field: ApplyField) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
  online: boolean;
  notice: ApplyNotice | null;
};

const USE_OPTIONS: readonly ChoiceOption<ProductUse>[] = PRODUCT_USES.map((value) => ({
  value,
  title: copy[`ap.use.${value}`],
  description: "",
}));

const DEAL_OPTIONS: readonly ChoiceOption<BrandDealBucket>[] = BRAND_DEAL_BUCKETS.map((value) => ({
  value,
  title: copy[`ap.deals.${value}`],
  description: "",
}));

function errorText(key: ApplyCopyKey | undefined, startup: string): string | undefined {
  if (key === undefined) return undefined;
  return fillCopy(copy[key], {
    startup,
    min: APPLY_LIMITS.ANGLE_MIN,
    max: APPLY_LIMITS.ANGLE_MAX,
  });
}

// S-10 (FES-001 section 17.2): the terms first, then four questions and one acknowledgement.
export function ApplyForm({
  offer,
  draft,
  errors,
  onChange,
  onBlur,
  onSubmit,
  submitting,
  online,
  notice,
}: ApplyFormProps) {
  const startup = offer.startupName;
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="apply-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
          {fillCopy(copy["ap.title"], { startup })}
        </h1>
        <p className="max-w-prose text-body-lg text-ink-soft">{copy["ap.sub"]}</p>
      </header>

      <InlineNotice tone="info">{copy["ap.mock.notice"]}</InlineNotice>

      <TermsCard offer={offer} />

      <FormField
        label={copy["ap.angle.label"]}
        helper={copy["ap.angle.helper"]}
        error={errorText(errors.angle, startup)}
        counter={{ current: draft.angle.length, max: APPLY_LIMITS.ANGLE_MAX }}
        disabled={submitting}
        id={APPLY_FIELD_IDS.angle}
      >
        {(control) => (
          <Textarea
            id={control.id}
            name="angle"
            rows={4}
            value={draft.angle}
            onChange={(event) => onChange({ angle: event.target.value })}
            onBlur={() => onBlur("angle")}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>

      <ChoiceCards
        name="productUse"
        legend={copy["ap.use.label"]}
        helper={copy["ap.use.helper"]}
        error={errorText(errors.productUse, startup)}
        options={USE_OPTIONS}
        value={draft.productUse}
        onChange={(productUse) => onChange({ productUse })}
        onBlur={() => onBlur("productUse")}
        firstInputId={APPLY_FIELD_IDS.productUse}
        disabled={submitting}
      />

      <FormField
        label={copy["ap.link.label"]}
        helper={copy["ap.link.helper"]}
        error={errorText(errors.link, startup)}
        disabled={submitting}
        id={APPLY_FIELD_IDS.link}
      >
        {(control) => (
          <Input
            id={control.id}
            name="link"
            type="url"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={copy["ap.link.placeholder"]}
            value={draft.link}
            onChange={(event) => onChange({ link: event.target.value })}
            onBlur={() => onBlur("link")}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>

      <ChoiceCards
        name="brandDeals"
        legend={copy["ap.deals.label"]}
        helper={copy["ap.deals.helper"]}
        options={DEAL_OPTIONS}
        value={draft.brandDeals}
        onChange={(brandDeals) => onChange({ brandDeals })}
        firstInputId="apply-deals"
        disabled={submitting}
      />

      <div className="flex flex-col gap-2">
        <label
          htmlFor={APPLY_FIELD_IDS.terms}
          className="flex min-h-11 cursor-pointer items-start gap-3 text-body text-ink"
        >
          <input
            id={APPLY_FIELD_IDS.terms}
            type="checkbox"
            checked={draft.termsAccepted}
            disabled={submitting}
            aria-invalid={errors.terms ? true : undefined}
            aria-describedby={errors.terms ? "apply-terms-error" : undefined}
            onChange={(event) => onChange({ termsAccepted: event.target.checked })}
            onBlur={() => onBlur("terms")}
            className="mt-1 size-5 shrink-0 accent-brand"
          />
          {copy["ap.terms.ack"]}
        </label>
        <div aria-live="polite">
          {errors.terms ? (
            <p id="apply-terms-error" className="text-caption text-disputed">
              {copy["ap.err.terms"]}
            </p>
          ) : null}
        </div>
      </div>

      <div className="pb-safe sticky bottom-0 z-10 flex flex-col gap-3 border-t border-line bg-paper py-3">
        {!online ? <InlineNotice tone="warn">{copy["ap.offline.blocked"]}</InlineNotice> : null}
        {notice ? <InlineNotice tone={notice.tone}>{copy[notice.key]}</InlineNotice> : null}
        <Button
          type="submit"
          disabled={!online}
          loading={submitting}
          loadingLabel={copy["ap.cta.sending"]}
          className="w-full sm:w-auto sm:self-start"
        >
          {copy["ap.cta"]}
        </Button>
      </div>
    </form>
  );
}
