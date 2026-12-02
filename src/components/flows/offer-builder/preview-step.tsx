import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { AlertCircleIcon } from "@/components/icons/alert-circle-icon";
import { CheckCircleIcon } from "@/components/icons/check-circle-icon";
import { LockIcon } from "@/components/icons/lock-icon";
import { InlineNotice } from "@/components/kit/inline-notice";
import { OfferDetail } from "@/components/offers/offer-detail";
import type { OfferView } from "@/components/offers/offer-types";
import { Button } from "@/components/ui/button";

export const AUTHORITY_CHECKBOX_ID = "ob-authority";

type PreviewStepProps = {
  offer: OfferView;
  termsClear: boolean;
  acknowledged: boolean;
  onAcknowledgedChange: (value: boolean) => void;
  showAuthorityError: boolean;
  publishing: boolean;
  publishError: string | null;
  offlineBlocked: boolean;
  onBack: () => void;
  onPublish: () => void;
};

// S-06. The PRD requires the authority tick before publishing (US-01); FES-001 has no control for it (OB-P4).
export function PreviewStep({
  offer,
  termsClear,
  acknowledged,
  onAcknowledgedChange,
  showAuthorityError,
  publishing,
  publishError,
  offlineBlocked,
  onBack,
  onPublish,
}: PreviewStepProps) {
  return (
    <div className="mx-auto flex w-full max-w-form flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-title-1 font-semibold text-ink">{copy["ob.preview.title"]}</h1>
        <InlineNotice tone="info">{copy["ob.mock.notice"]}</InlineNotice>
        <ul className="flex flex-col gap-2">
          <li className="flex items-center gap-2 text-body text-ink">
            {termsClear ? <CheckCircleIcon size={20} /> : <AlertCircleIcon size={20} />}
            {termsClear ? copy["ob.check.terms.ok"] : copy["ob.check.terms.fail"]}
          </li>
          <li className="flex items-center gap-2 text-body text-ink">
            <LockIcon size={20} />
            {copy["ob.check.disclosure.ok"]}
          </li>
        </ul>
      </div>

      <OfferDetail offer={offer} headingLevel="h2" />

      <div className="flex flex-col gap-3">
        <label htmlFor={AUTHORITY_CHECKBOX_ID} className="flex min-h-11 cursor-pointer items-start gap-3 text-body text-ink">
          <input
            id={AUTHORITY_CHECKBOX_ID}
            type="checkbox"
            checked={acknowledged}
            aria-invalid={showAuthorityError || undefined}
            onChange={(event) => onAcknowledgedChange(event.target.checked)}
            className="mt-1 size-5 shrink-0 accent-brand"
          />
          {copy["ob.authority"]}
        </label>
        {showAuthorityError ? (
          <p className="text-caption text-disputed" aria-live="polite">
            {copy["ob.err.authority"]}
          </p>
        ) : null}
        {offlineBlocked ? <InlineNotice tone="warn">{copy["ob.offline.blocked"]}</InlineNotice> : null}
        {publishError ? <InlineNotice tone="error">{publishError}</InlineNotice> : null}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button onClick={onPublish} loading={publishing} loadingLabel={copy["ob.publish.loading"]}>
            {copy["ob.publish.cta"]}
          </Button>
          <Button variant="secondary" onClick={onBack} disabled={publishing}>
            {copy["ob.edit"]}
          </Button>
        </div>
      </div>
    </div>
  );
}
