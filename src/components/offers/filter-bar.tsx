import Link from "next/link";
import type { ReactNode } from "react";
import { fillCopy } from "@/components/copy/fill-copy";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { FilterChip } from "./filter-chip";
import { payBucketLabel } from "./filter-labels";
import { objectiveLabel, usageRightsLabel } from "./offer-labels";
import {
  activeFilterCount,
  PAY_BUCKETS,
  toggleFilter,
  type BoardFilters,
  type FilterKey,
} from "./offer-filters";
import { OBJECTIVES, USAGE_RIGHTS } from "./offer-types";

type FilterBarProps = {
  filters: BoardFilters;
  formats: readonly string[];
};

type GroupProps = {
  id: string;
  title: string;
  children: ReactNode;
};

function Group({ id, title, children }: GroupProps) {
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <p id={id} className="text-label text-ink-muted">
        {title}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

// Filters live in the URL, so a filtered board can be shared and Back works (FES-001 section 4.2).
// The FES "Filters" sheet needs the sheet component (Radix, Vaul), which is not installed; this is a disclosure.
export function FilterBar({ filters, formats }: FilterBarProps) {
  const count = activeFilterCount(filters);
  const chip = (key: FilterKey, value: string, label: string) => (
    <FilterChip
      key={`${key}:${value}`}
      label={label}
      active={filters[key] === value}
      next={toggleFilter(filters, key, value)}
    />
  );
  return (
    <details open={count > 0} className="rounded-xl border border-line bg-surface">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 text-label text-ink">
        {count > 0 ? fillCopy(copy["board.filters.active"], { n: count }) : copy["board.filters"]}
      </summary>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <Group id="filter-format" title={copy["board.filter.format"]}>
          {formats.map((format) => chip("format", format, format))}
        </Group>
        <Group id="filter-pay" title={copy["board.filter.pay"]}>
          {PAY_BUCKETS.map((bucket) => chip("pay", bucket.id, payBucketLabel(bucket)))}
        </Group>
        <Group id="filter-goal" title={copy["board.filter.goal"]}>
          {OBJECTIVES.map((value) => chip("objective", value, objectiveLabel(value)))}
        </Group>
        <Group id="filter-rights" title={copy["board.filter.rights"]}>
          {USAGE_RIGHTS.map((value) => chip("rights", value, usageRightsLabel(value)))}
        </Group>
        {count > 0 ? (
          <Link href="/offers" className="inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2">
            {copy["board.empty.filtered.action"]}
          </Link>
        ) : null}
      </div>
    </details>
  );
}
