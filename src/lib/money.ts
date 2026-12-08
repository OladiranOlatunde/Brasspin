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

export function addCents(left: number, right: number): number {
  const result = BigInt(left) + BigInt(right);
  if (result > BigInt(Number.MAX_SAFE_INTEGER) || result < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError("Money must remain within the safe integer range of cents.");
  }
  return Number(result);
}

export function parseUsdInput(value: string): number | null {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) return null;
  const cents = BigInt(match[2] ?? "0") * 100n + BigInt((match[3] ?? "").padEnd(2, "0"));
  const signed = match[1] === "-" ? -cents : cents;
  if (signed > BigInt(Number.MAX_SAFE_INTEGER) || signed < BigInt(Number.MIN_SAFE_INTEGER)) return null;
  return Number(signed);
}

export function formatUsdInput(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError("Money must be a whole number of cents.");
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.trunc(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

// Average of whole cents over a count, rounded half up to a whole cent. Integer maths only.
export function divideCentsRounded(cents: number, count: number): number {
  if (!Number.isSafeInteger(cents) || !Number.isSafeInteger(count) || count <= 0) {
    throw new RangeError("Divide whole cents by a positive whole count.");
  }
  return Math.floor((cents * 2 + count) / (count * 2));
}

// Whole cents over a positive count, rounded UP to the next cent: what "about $X per deal" shows,
// so a displayed price per deal is never below the true one. Integer maths only.
export function divideCentsCeil(cents: number, count: number): number {
  if (!Number.isSafeInteger(cents) || cents < 0 || !Number.isSafeInteger(count) || count <= 0) {
    throw new RangeError("Divide whole cents by a positive whole count.");
  }
  return Math.floor((cents + count - 1) / count);
}

// Whole cents over a positive whole number, rounded DOWN. Integer maths only.
export function divideCentsFloor(cents: number, count: number): number {
  if (!Number.isSafeInteger(cents) || cents < 0 || !Number.isSafeInteger(count) || count <= 0) {
    throw new RangeError("Divide whole cents by a positive whole count.");
  }
  return Math.floor(cents / count);
}
