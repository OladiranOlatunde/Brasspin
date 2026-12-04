import { cn } from "@/components/cn";
import { FILTER_KEYS, type BoardFilters } from "./offer-filters";

type FilterChipProps = {
  label: string;
  active: boolean;
  // The filters as they will be after this chip is pressed; they become the next URL.
  next: BoardFilters;
};

// A toggle that works without JavaScript: a GET form carrying the next filter state to the same page (FES-001 section 4.2).
export function FilterChip({ label, active, next }: FilterChipProps) {
  return (
    <form method="get" action="/offers">
      {FILTER_KEYS.map((key) => {
        const value = next[key];
        return value === null ? null : <input key={key} type="hidden" name={key} value={value} />;
      })}
      <button
        type="submit"
        aria-pressed={active}
        className={cn(
          "press min-h-11 rounded-full border px-4 text-label",
          active
            ? "border-brand bg-brand-tint text-brand-ink"
            : "border-field-edge bg-surface text-ink hover:border-ink-muted",
        )}
      >
        {label}
      </button>
    </form>
  );
}
