import { cn } from "@/components/cn";

type ControlStyleOptions = {
  invalid?: boolean;
  className?: string;
};

// Inputs are at least 44px tall with 16px text on mobile (FES-001 DR-43).
const CONTROL =
  "w-full rounded-lg border bg-surface px-3 text-base text-ink md:text-body placeholder:text-ink-muted disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-disabled disabled:placeholder:text-ink-disabled";

export function inputStyles({ invalid = false, className }: ControlStyleOptions = {}): string {
  return cn(
    CONTROL,
    "min-h-11",
    invalid ? "border-disputed" : "border-field-edge hover:border-ink-muted disabled:border-line",
    className,
  );
}

export function textareaStyles({ invalid = false, className }: ControlStyleOptions = {}): string {
  return cn(
    CONTROL,
    "min-h-24 py-2",
    invalid ? "border-disputed" : "border-field-edge hover:border-ink-muted disabled:border-line",
    className,
  );
}
