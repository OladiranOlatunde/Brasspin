import Link from "next/link";
import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { CopyButton } from "@/components/kit/copy-button";
import { InlineNotice } from "@/components/kit/inline-notice";
import { buttonStyles } from "@/components/ui/button-styles";

type PublishedStepProps = {
  offerUrl: string;
};

// FES-001 section 14.4 F-6. The one permitted celebration (section 11.6) needs the motion package, which is not installed.
export function PublishedStep({ offerUrl }: PublishedStepProps) {
  return (
    <div className="mx-auto flex w-full max-w-form flex-col items-start gap-4 py-12">
      <h1 className="text-title-1 font-semibold text-ink">{copy["fo.live.title"]}</h1>
      <p className="max-w-prose text-body-lg text-ink-soft">{copy["fo.live.body"]}</p>
      <InlineNotice tone="info">{copy["ob.mock.notice"]}</InlineNotice>
      <div className="flex flex-col gap-3 sm:flex-row">
        <CopyButton text={offerUrl} label={copy["fo.live.cta.primary"]} copiedLabel={copy["fo.live.cta.copied"]} />
        <Link href="/founder/offers" className={buttonStyles({ variant: "secondary" })}>
          {copy["fo.live.cta.secondary"]}
        </Link>
      </div>
    </div>
  );
}
