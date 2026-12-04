// The only place money is formatted. Money is integer cents (USD); this uses integer
// arithmetic only, never a float, and always shows two decimals (AGENTS.md 8).

export function isCents(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function formatUsd(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError("Money must be a whole number of cents.");
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  const dollars = Math.trunc(absolute / 100);
  const remainder = absolute % 100;
  return `${sign}$${dollars.toLocaleString("en-US")}.${String(remainder).padStart(2, "0")}`;
}

// Integer-cents arithmetic lives here so the cents lint rule (FES-001 9.5, ADR-006) can stay on everywhere else.
export function subtractCents(minuend: number, subtrahend: number): number {
  return minuend - subtrahend;
}

export function multiplyCents(cents: number, count: number): number {
  return cents * count;
}
