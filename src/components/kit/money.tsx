import { STATUS_TONES, type StatusTone } from "@/components/status/status-tones";
import { splitCents } from "@/components/money/currency";
import { cn } from "@/components/cn";

type MoneySize = "num" | "lg" | "xl";
type MoneyTone = "neutral" | StatusTone;

type MoneyProps = {
  cents: number;
  size?: MoneySize;
  tone?: MoneyTone;
  className?: string;
};

const SIZES: Record<MoneySize, string> = {
  num: "text-num",
  lg: "text-num-lg",
  xl: "text-num-xl",
};

// Integer cents in, "$1,250.00" out: ledger numerals with the decimals in ink-muted (FES-001 section 8.6 #1).
export function Money({ cents, size = "num", tone = "neutral", className }: MoneyProps) {
  const { whole, fraction } = splitCents(cents);
  const toneClass = tone === "neutral" ? "text-ink" : STATUS_TONES[tone].textClass;
  return (
    <span className={cn("num font-medium whitespace-nowrap", SIZES[size], toneClass, className)}>
      {whole}
      <span className={tone === "neutral" ? "text-ink-muted" : undefined}>{fraction}</span>
    </span>
  );
}
