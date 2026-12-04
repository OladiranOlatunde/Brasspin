import { fillCopy } from "@/components/copy/fill-copy";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { formatCents } from "@/components/money/currency";

type BoardHeroProps = {
  range: { minCents: number; maxCents: number } | null;
};

// Outcome first. The range line comes only from live offers and is absent below three (FES-001 section 17.12).
export function BoardHero({ range }: BoardHeroProps) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-title-1 font-semibold text-ink">{copy["board.hero.title"]}</h1>
      <p className="max-w-prose text-body-lg text-ink-soft">{copy["board.hero.sub"]}</p>
      {range ? (
        <p className="num text-num text-ink-muted">
          {fillCopy(copy["board.hero.range"], {
            min: formatCents(range.minCents),
            max: formatCents(range.maxCents),
          })}
        </p>
      ) : null}
    </header>
  );
}
