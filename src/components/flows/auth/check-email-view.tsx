import { AUTH_COPY as copy, type AuthCopyKey } from "@/components/copy/auth";
import { fillCopy } from "@/components/copy/fill-copy";
import { InlineNotice } from "@/components/kit/inline-notice";
import { BRAND } from "@/config/brand";
import { MAGIC_LINK_TTL_MINUTES } from "@/config/constants";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";

export type CheckEmailViewProps = {
  email: string;
  secondsUntilResend: number;
  resending: boolean;
  online: boolean;
  notice: AuthCopyKey | null;
  onResend: () => void;
  onChangeEmail: () => void;
};

// S-02, state "sent" (FES-001 section 14.3). It replaces the form in place; "Open Mail" is the one ink button.
export function CheckEmailView({
  email,
  secondsUntilResend,
  resending,
  online,
  notice,
  onResend,
  onChangeEmail,
}: CheckEmailViewProps) {
  const [before, after] = fillCopy(copy["auth.sent.body"], { minutes: MAGIC_LINK_TTL_MINUTES }).split("{email}");
  const waiting = secondsUntilResend > 0;

  return (
    <div className="fade-in flex flex-col gap-6">
      <h1 id="auth-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
        {copy["auth.sent.title"]}
      </h1>

      <p className="text-body-lg text-ink-soft">
        {before}
        <strong className="break-all font-semibold text-ink">{email}</strong>
        {after}
      </p>

      {notice ? <InlineNotice tone="error">{copy[notice]}</InlineNotice> : null}

      <div className="flex flex-col gap-3">
        <a href="mailto:" className={buttonStyles({ className: "w-full" })}>
          {copy["auth.sent.open"]}
        </a>
        <Button
          variant="secondary"
          onClick={onResend}
          disabled={waiting || !online}
          loading={resending}
          loadingLabel={copy["auth.cta.sending"]}
          className="w-full"
        >
          {waiting ? fillCopy(copy["auth.sent.resend.wait"], { seconds: secondsUntilResend }) : copy["auth.sent.resend"]}
        </Button>
        {!online ? <p className="text-caption text-ink-muted">{copy["auth.offline.note"]}</p> : null}
        <button
          type="button"
          onClick={onChangeEmail}
          className="min-h-11 self-start text-label text-brand underline underline-offset-2"
        >
          {copy["auth.sent.wrong"]}
        </button>
      </div>

      <p className="text-caption text-ink-muted">{fillCopy(copy["auth.sent.tip"], { brand: BRAND.name })}</p>
    </div>
  );
}
