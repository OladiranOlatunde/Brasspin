import type { FormEvent } from "react";
import { AUTH_COPY as copy, type AuthCopyKey } from "@/components/copy/auth";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { Money } from "@/components/kit/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OFFERS_COPY as offersCopy } from "@/components/copy/offers";
import { AUTH_LIMITS } from "./auth-logic";

export type OfferSummary = { startupName: string; payCents: number | null };

export type SignInFormProps = {
  title: string;
  summary: OfferSummary | null;
  email: string;
  onEmailChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
  online: boolean;
  fieldError: AuthCopyKey | null;
  notice: { tone: "error" | "warn"; key: AuthCopyKey } | null;
};

// S-02, state "idle" and "submitting" (FES-001 section 14.3). One field, one ink button.
export function SignInForm({
  title,
  summary,
  email,
  onEmailChange,
  onSubmit,
  submitting,
  online,
  fieldError,
  notice,
}: SignInFormProps) {
  return (
    <div className="fade-in flex flex-col gap-6">
      <h1 id="auth-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
        {title}
      </h1>

      {summary ? (
        <div className="flex flex-wrap items-baseline gap-x-2 rounded-xl border border-line bg-surface p-4">
          <span className="text-label text-ink">{summary.startupName}</span>
          {summary.payCents !== null ? (
            <span className="flex items-baseline gap-2">
              <Money cents={summary.payCents} />
              <span className="text-caption text-ink-muted">{offersCopy["of.perCreator"]}</span>
            </span>
          ) : null}
        </div>
      ) : null}

      {notice ? <InlineNotice tone={notice.tone}>{copy[notice.key]}</InlineNotice> : null}

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormField
          label={copy["auth.email.label"]}
          helper={copy["auth.helper"]}
          error={fieldError ? copy[fieldError] : undefined}
          disabled={submitting}
        >
          {(control) => (
            <Input
              id={control.id}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={AUTH_LIMITS.EMAIL_MAX_LENGTH}
              placeholder={copy["auth.email.placeholder"]}
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              invalid={control.invalid}
              disabled={control.disabled}
              aria-describedby={control["aria-describedby"]}
            />
          )}
        </FormField>

        {!online ? <p className="text-caption text-ink-muted">{copy["auth.offline.note"]}</p> : null}

        <Button
          type="submit"
          disabled={!online}
          loading={submitting}
          loadingLabel={copy["auth.cta.sending"]}
          className="w-full"
        >
          {copy["auth.cta"]}
        </Button>
      </form>

      <p className="text-caption text-ink-muted">{copy["auth.legal"]}</p>
    </div>
  );
}
