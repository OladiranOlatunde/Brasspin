import Link from "next/link";
import { CREATOR_KIT_COPY as copy } from "@/components/copy/creator-kit";
import { CopyButton } from "@/components/kit/copy-button";
import { InlineNotice } from "@/components/kit/inline-notice";
import type { OfferView } from "@/components/offers/offer-types";
import { PageHeader } from "@/components/shell/page-header";
import { buttonStyles } from "@/components/ui/button-styles";
import { creatorKitBlocks } from "./creator-kit-content";

type CreatorKitViewProps = { offer: OfferView };

export function CreatorKitView({ offer }: CreatorKitViewProps) {
  const blocks = creatorKitBlocks(offer);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={copy.title} />
      <div className="mb-5 flex flex-col gap-3">
        <InlineNotice tone="info">{copy.sample}</InlineNotice>
        <p className="text-sm text-ink-muted">{copy.note}</p>
        <p className="text-sm text-ink-muted">{copy.paidLabel}: use the disclosure wording in this kit on the post.</p>
      </div>
      <div className="flex flex-col gap-4">
        {blocks.map((block) => (
          <section key={block.id} className="rounded-xl border border-line bg-paper p-5" aria-labelledby={`kit-${block.id}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 id={`kit-${block.id}`} className="text-lg font-semibold">{block.title}</h2>
              <CopyButton text={block.text} label={`${copy.copy} ${block.title}`} copiedLabel={copy.copied} variant="secondary" />
            </div>
            <p className="mt-3 whitespace-pre-line text-body text-ink-soft">{block.text}</p>
          </section>
        ))}
      </div>
      <Link className={`${buttonStyles({ variant: "secondary" })} mt-6 underline`} href="/creator/deals">{copy.back}</Link>
    </div>
  );
}
