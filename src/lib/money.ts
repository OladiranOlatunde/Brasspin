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

export function addCents(first: number, second: number): number {
  return first + second;
}

// Whole cents to the plain "12.34" a number input shows. Integer maths only.
export function centsToInputValue(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError("Money must be a whole number of cents.");
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.trunc(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

// What a person typed ("12", "12.3", "12.34", "-1.50") to whole cents, or null if it is not a plain amount
// with at most two decimals. Parsed as digits, never through a float.
export function inputValueToCents(text: string): number | null {
  const match = /^(-?)(\d{1,9})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (match === null) return null;
  const whole = Number(match[2]);
  const fraction = Number((match[3] ?? "").padEnd(2, "0"));
  const cents = whole * 100 + fraction;
  return match[1] === "-" ? -cents : cents;
}
