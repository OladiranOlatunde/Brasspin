"use client";

import { useState } from "react";
import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { OfferCard } from "@/components/offers/offer-card";
import { OfferDetail } from "@/components/offers/offer-detail";
import type { OfferView } from "@/components/offers/offer-types";
import { cn } from "@/components/cn";

type PreviewPaneProps = {
  offer: OfferView;
};

type Tab = "page" | "card";

// Live creator's-eye preview: the same OfferDetail and OfferCard the public pages use (FES-001 section 15.4).
export function PreviewPane({ offer }: PreviewPaneProps) {
  const [tab, setTab] = useState<Tab>("page");
  const button = (value: Tab, label: string) => (
    <button
      type="button"
      aria-pressed={tab === value}
      onClick={() => setTab(value)}
      className={cn(
        "press min-h-11 flex-1 rounded-lg px-3 text-label",
        tab === value ? "bg-brand-tint text-brand-ink" : "text-ink-soft hover:bg-sunken",
      )}
    >
      {label}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={copy["ob.preview.title"]} className="flex gap-1 rounded-xl border border-line bg-surface p-1">
        {button("page", copy["ob.preview.tab.page"])}
        {button("card", copy["ob.preview.tab.card"])}
      </div>
      <p className="text-caption text-ink-muted">{copy["ob.preview.caption"]}</p>
      {tab === "page" ? <OfferDetail offer={offer} headingLevel="h2" /> : <OfferCard offer={offer} />}
    </div>
  );
}
