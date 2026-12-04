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
  ACTIVE_DEAL_BANDS,
  PLATFORMS,
  USES_PRODUCT_ANSWERS,
  type ActiveDealBand,
  type ApplyDraft,
  type ApplyField,
  type Platform,
  type UsesProduct,
} from "./apply-draft";
import { APPLY_LIMITS } from "./apply-limits";
import { invalidLinkRows, codePoints, type ApplyErrors } from "./apply-validation";
import { TermsCard } from "./terms-card";
import { WorkLinksField } from "./work-links-field";

export const APPLY_FIELD_IDS: Record<ApplyField, string> = {
  displayName: "apply-name",
  pitch: "apply-pitch",
  platform: "apply-platform",
  usesProduct: "apply-use",
  usesNote: "apply-use-note",
  workLinks: "apply-link",
  comprehensionNote: "apply-compre",
  terms: "apply-terms",
  adult: "apply-adult",
};

export type ApplyNotice = { tone: "error" | "warn"; key: ApplyCopyKey };

export type ApplyFormProps = {
  offer: OfferView;
  draft: ApplyDraft;
  errors: ApplyErrors;
  firstApplication: boolean;
  onChange: (patch: Partial<ApplyDraft>) => void;
  onBlur: (field: ApplyField) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
  online: boolean;
  notice: ApplyNotice | null;
};

const USE_OPTIONS: readonly ChoiceOption<UsesProduct>[] = USES_PRODUCT_ANSWERS.map((value) => ({
  value,
  title: copy[`ap.use.${value}`],
  description: "",
}));

const PLATFORM_OPTIONS: readonly ChoiceOption<Platform>[] = PLATFORMS.map((value) => ({
  value,
  title: copy[`ap.platform.${value}`],
  description: "",
}));

const DEAL_OPTIONS: readonly ChoiceOption<ActiveDealBand>[] = ACTIVE_DEAL_BANDS.map((value) => ({
  value,
  title: copy[`ap.deals.${value}`],
  description: "",
}));

const MAX_FOR_ERROR: Partial<Record<ApplyCopyKey, number>> = {
  "ap.err.pitch.max": APPLY_LIMITS.PITCH_MAX,
  "ap.err.note.max": APPLY_LIMITS.NOTE_MAX,
  "ap.err.compre.max": APPLY_LIMITS.COMPREHENSION_MAX,
  "ap.err.name": APPLY_LIMITS.DISPLAY_NAME_MAX,
};

function errorText(key: ApplyCopyKey | undefined, startup: string): string | undefined {
  if (key === undefined) return undefined;
  return fillCopy(copy[key], {
    startup,
    max: MAX_FOR_ERROR[key] ?? APPLY_LIMITS.PITCH_MAX,
    min: APPLY_LIMITS.DISPLAY_NAME_MIN,
  });
}

type CheckboxProps = {
  id: string;
  label: string;
  checked: boolean;
  error: string | undefined;
  disabled: boolean;
  onChange: (checked: boolean) => void;
  onBlur: () => void;
};

function Tick({ id, label, checked, error, disabled, onChange, onBlur }: CheckboxProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 text-body text-ink">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(event.target.checked)}
          onBlur={onBlur}
          className="mt-1 size-5 shrink-0 accent-brand"
        />
        {label}
      </label>
      <div aria-live="polite">
        {error ? (
          <p id={errorId} className="text-caption text-disputed">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// S-10. The fields and behaviour are the PRD's (US-04, R21); the look and the wording are FES-001's.
export function ApplyForm({
  offer,
  draft,
  errors,
  firstApplication,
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

      {firstApplication ? (
        <FormField
          label={copy["ap.name.label"]}
          helper={copy["ap.name.helper"]}
          error={errorText(errors.displayName, startup)}
          disabled={submitting}
          id={APPLY_FIELD_IDS.displayName}
        >
          {(control) => (
            <Input
              id={control.id}
              name="displayName"
              autoComplete="name"
              value={draft.displayName}
              onChange={(event) => onChange({ displayName: event.target.value })}
              onBlur={() => onBlur("displayName")}
              invalid={control.invalid}
              disabled={control.disabled}
              aria-describedby={control["aria-describedby"]}
            />
          )}
        </FormField>
      ) : null}

      <FormField
        label={copy["ap.pitch.label"]}
        helper={copy["ap.pitch.helper"]}
        error={errorText(errors.pitch, startup)}
        counter={{ current: codePoints(draft.pitch), max: APPLY_LIMITS.PITCH_MAX }}
        disabled={submitting}
        id={APPLY_FIELD_IDS.pitch}
      >
        {(control) => (
          <Textarea
            id={control.id}
            name="pitch"
            rows={4}
            value={draft.pitch}
            onChange={(event) => onChange({ pitch: event.target.value })}
            onBlur={() => onBlur("pitch")}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>

      <ChoiceCards
        name="platform"
        legend={copy["ap.platform.label"]}
        helper={copy["ap.platform.helper"]}
        error={errorText(errors.platform, startup)}
        options={PLATFORM_OPTIONS}
        value={draft.platform}
        onChange={(platform) => onChange({ platform })}
        onBlur={() => onBlur("platform")}
        firstInputId={APPLY_FIELD_IDS.platform}
        disabled={submitting}
      />

      <ChoiceCards
        name="usesProduct"
        legend={copy["ap.use.label"]}
        helper={copy["ap.use.helper"]}
        error={errorText(errors.usesProduct, startup)}
        options={USE_OPTIONS}
        value={draft.usesProduct}
        onChange={(usesProduct) => onChange({ usesProduct })}
        onBlur={() => onBlur("usesProduct")}
        firstInputId={APPLY_FIELD_IDS.usesProduct}
        disabled={submitting}
      />

      <FormField
        label={copy["ap.note.label"]}
        helper={copy["ap.note.helper"]}
        error={errorText(errors.usesNote, startup)}
        disabled={submitting}
        id={APPLY_FIELD_IDS.usesNote}
      >
        {(control) => (
          <Input
            id={control.id}
            name="usesNote"
            value={draft.usesNote}
            onChange={(event) => onChange({ usesNote: event.target.value })}
            onBlur={() => onBlur("usesNote")}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>

      <WorkLinksField
        links={draft.workLinks}
        invalidRows={invalidLinkRows(draft)}
        error={errorText(errors.workLinks, startup)}
        firstInputId={APPLY_FIELD_IDS.workLinks}
        disabled={submitting}
        onChange={(workLinks) => onChange({ workLinks })}
        onBlur={() => onBlur("workLinks")}
      />

      <ChoiceCards
        name="activeDeals"
        legend={copy["ap.deals.label"]}
        helper={copy["ap.deals.helper"]}
        options={DEAL_OPTIONS}
        value={draft.activeDeals}
        onChange={(activeDeals) => onChange({ activeDeals })}
        firstInputId="apply-deals"
        disabled={submitting}
      />

      <FormField
        label={copy["ap.compre.label"]}
        helper={copy["ap.compre.helper"]}
        error={errorText(errors.comprehensionNote, startup)}
        disabled={submitting}
        id={APPLY_FIELD_IDS.comprehensionNote}
      >
        {(control) => (
          <Input
            id={control.id}
            name="comprehensionNote"
            value={draft.comprehensionNote}
            onChange={(event) => onChange({ comprehensionNote: event.target.value })}
            onBlur={() => onBlur("comprehensionNote")}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>

      <Tick
        id={APPLY_FIELD_IDS.terms}
        label={copy["ap.terms.ack"]}
        checked={draft.termsAccepted}
        error={errors.terms ? copy["ap.err.terms"] : undefined}
        disabled={submitting}
        onChange={(termsAccepted) => onChange({ termsAccepted })}
        onBlur={() => onBlur("terms")}
      />

      {firstApplication ? (
        <Tick
          id={APPLY_FIELD_IDS.adult}
          label={copy["ap.adult.ack"]}
          checked={draft.adultAttested}
          error={errors.adult ? copy["ap.err.adult"] : undefined}
          disabled={submitting}
          onChange={(adultAttested) => onChange({ adultAttested })}
          onBlur={() => onBlur("adult")}
        />
      ) : null}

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
