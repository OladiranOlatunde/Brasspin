// Money is integer cents and USD. These helpers only ever hold integers: no float arithmetic (AGENTS.md section 7).

const AMOUNT_PATTERN = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;
const MAX_SAFE_CENTS_DIGITS = 12;

// Returns null for anything that is not a plain dollar amount with at most two decimals.
export function parseMoneyInput(text: string): number | null {
  const match = AMOUNT_PATTERN.exec(text.trim());
  if (!match) return null;
  const whole = (match[1] ?? "").replace(/,/g, "");
  if (whole.length > MAX_SAFE_CENTS_DIGITS) return null;
  const fraction = (match[2] ?? "").padEnd(2, "0");
  return Number(whole) * 100 + Number(fraction);
}

const MINUS = "\u2212";

// The two halves of $1,250.00: the whole-dollar part and ".00" (FES-001 section 8.6, Money).
export function splitCents(cents: number): { whole: string; fraction: string } {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.trunc(abs / 100);
  const remainder = abs % 100;
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return {
    whole: `${negative ? MINUS : ""}$${grouped}`,
    fraction: `.${String(remainder).padStart(2, "0")}`,
  };
}

// $1,250.00 with two decimals always (FES-001 DR-34) and a true minus (CR-12).
export function formatCents(cents: number): string {
  const { whole, fraction } = splitCents(cents);
  return `${whole}${fraction}`;
}

// Text shown in an input after blur: no symbol or grouping, always two decimals.
export function centsToInputText(cents: number): string {
  const abs = Math.abs(Math.trunc(cents));
  return `${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function multiplyCents(cents: number, count: number): number {
  return cents * count;
}
