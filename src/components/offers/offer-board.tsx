"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { Card } from "@/components/kit/card";
import { BoardHero } from "@/components/offers/board-hero";
import { FilterBar } from "@/components/offers/filter-bar";
import { OfferCard } from "@/components/offers/offer-card";
import { formatsOf, listBoard, parseFilters, payRange } from "@/components/offers/offer-filters";
import { toOfferListItem, type ApiOffer } from "@/components/offers/api-offers";
import { buttonStyles } from "@/components/ui/button-styles";

export function OfferBoard({ params }: { params: Record<string, string | string[] | undefined> }) {
  const [items, setItems] = useState<ReturnType<typeof toOfferListItem>[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const load = useCallback(async () => {
    setState("loading");
    try {
      const response = await fetch("/api/v1/offers?limit=100", { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error("Offer list request failed");
      const body = await response.json() as { items: ApiOffer[] };
      setItems(body.items.map(toOfferListItem));
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const formats = useMemo(() => formatsOf(items), [items]);
  const filters = useMemo(() => parseFilters(params, formats), [params, formats]);
  const visible = useMemo(() => listBoard(items, filters), [items, filters]);

  return <>
    <BoardHero range={payRange(items)} />
    <FilterBar filters={filters} formats={formats} />
    <section aria-labelledby="board-results">
      <h2 id="board-results" className="sr-only">{copy["board.results"]}</h2>
      {state === "loading" ? <Card state={{ status: "loading" }} /> : null}
      {state === "error" ? <Card state={{ status: "error", message: copy["board.api.error"], action: <button className={buttonStyles({ variant: "secondary" })} type="button" onClick={() => void load()}>{copy["board.api.retry"]}</button> }} /> : null}
      {state === "ready" && visible.length === 0 ? <Card
        emptyHeadingLevel="h3"
        state={items.length > 0
          ? { status: "empty", title: copy["board.empty.filtered.title"], body: copy["board.empty.filtered.body"], action: <Link href="/offers" className={buttonStyles()}>{copy["board.empty.filtered.action"]}</Link> }
          : { status: "empty", title: copy["board.empty.first.title"], body: copy["board.empty.first.body"] }}
      /> : null}
      {state === "ready" && visible.length > 0 ? <ul className="grid gap-4 sm:grid-cols-2">
        {visible.map(({ offer }) => <li key={offer.slug} className="flex"><OfferCard offer={offer} href={`/offers/${offer.slug}`} className="w-full" /></li>)}
      </ul> : null}
    </section>
  </>;
}
