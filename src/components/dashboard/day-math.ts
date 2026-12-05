const MS_PER_DAY = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

// Whole days since 1970-01-01 for a YYYY-MM-DD string, or null if it is not a real date.
function dayNumber(iso: string): number | null {
  const match = ISO_DAY.exec(iso);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.getTime() / MS_PER_DAY;
}

// The date `days` after `iso` as YYYY-MM-DD, or null if `iso` is not a real date.
export function addDays(iso: string, days: number): string | null {
  const start = dayNumber(iso);
  if (start === null) return null;
  return new Date((start + days) * MS_PER_DAY).toISOString().slice(0, 10);
}

// Days from `fromIso` to `toIso`: positive when `toIso` is later. Null if either is not a real date.
export function daysUntil(fromIso: string, toIso: string): number | null {
  const from = dayNumber(fromIso);
  const to = dayNumber(toIso);
  return from === null || to === null ? null : to - from;
}
