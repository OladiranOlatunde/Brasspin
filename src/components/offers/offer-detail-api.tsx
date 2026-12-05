"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { Card } from "@/components/kit/card";
import { OfferDetail } from "@/components/offers/offer-detail";
import { toOfferListItem, type ApiOffer } from "@/components/offers/api-offers";
import { buttonStyles } from "@/components/ui/button-styles";

export function OfferDetailApi({ slug }: { slug: string }) {
  const [offer, setOffer] = useState<ReturnType<typeof toOfferListItem>["offer"] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error" | "missing">("loading");

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/offers/${encodeURIComponent(slug)}`, { cache: "no-store", headers: { accept: "application/json" } })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 404) { setState("missing"); return; }
        if (!response.ok) throw new Error("Offer request failed");
        const body = await response.json() as ApiOffer;
        setOffer(toOfferListItem(body).offer);
        setState("ready");
      })
      .catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, [slug]);

  if (state === "loading") return <Card state={{ status: "loading" }} />;
  if (state === "missing") return <Card state={{ status: "empty", title: copy["of.notfound.title"], body: copy["of.notfound.body"], action: <Link href="/offers" className={buttonStyles()}>{copy["of.notfound.action"]}</Link> }} />;
  if (state === "error" || !offer) return <Card state={{ status: "error", message: copy["of.api.error"], action: <button className={buttonStyles({ variant: "secondary" })} type="button" onClick={() => window.location.reload()}>{copy["of.api.retry"]}</button> }} />;
  return <OfferDetail offer={offer} action={offer.status === "live" ? <div className="pb-safe sticky bottom-0 z-10 border-t border-line bg-paper py-3"><Link href={`/offers/${offer.slug}/apply`} className={buttonStyles({ className: "w-full sm:w-auto" })}>{copy["of.apply"]}</Link></div> : undefined} />;
}
