import {
  OBJECTIVES,
  USAGE_RIGHTS,
  type Objective,
  type UsageRights,
} from "./offer-types";
import type { OfferListItem } from "./offer-types";

// FES-001 section 17.7: filter by format, pay range, objective and usage rights. State lives in the URL.
export type PayBucketId = "low" | "mid" | "high";

export type PayBucket = {
  id: PayBucketId;
  minCents: number; // inclusive
  belowCents: number | null; // exclusive, null for no upper bound
};

// Board display buckets. Not a rule from the PRD; the founder can retune them.
export const PAY_BUCKETS: readonly PayBucket[] = [
  { id: "low", minCents: 0, belowCents: 10000 },
  { id: "mid", minCents: 10000, belowCents: 25000 },
  { id: "high", minCents: 25000, belowCents: null },
];

export type BoardFilters = {
  format: string | null;
  pay: PayBucketId | null;
  objective: Objective | null;
  rights: UsageRights | null;
};

export const NO_FILTERS: BoardFilters = { format: null, pay: null, objective: null, rights: null };

export type FilterKey = keyof BoardFilters;

export const FILTER_KEYS: readonly FilterKey[] = ["format", "pay", "objective", "rights"];

type RawParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" && first.trim() !== "" ? first.trim() : null;
}

// URL input is untrusted: anything unknown is ignored rather than trusted or thrown on.
export function parseFilters(params: RawParams, knownFormats: readonly string[]): BoardFilters {
  const format = single(params.format);
  const pay = single(params.pay);
  const objective = single(params.objective);
  const rights = single(params.rights);
  return {
    format:
      format === null ? null : (knownFormats.find((known) => known.toLowerCase() === format.toLowerCase()) ?? null),
    pay: PAY_BUCKETS.find((bucket) => bucket.id === pay)?.id ?? null,
    objective: OBJECTIVES.find((value) => value === objective) ?? null,
    rights: USAGE_RIGHTS.find((value) => value === rights) ?? null,
  };
}

export function activeFilterCount(filters: BoardFilters): number {
  return FILTER_KEYS.filter((key) => filters[key] !== null).length;
}

export function toQuery(filters: BoardFilters): string {
  const query = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value !== null) query.set(key, value);
  }
  const text = query.toString();
  return text === "" ? "" : `?${text}`;
}

// Choosing the active chip again clears it.
export function toggleFilter(filters: BoardFilters, key: FilterKey, value: string): BoardFilters {
  return { ...filters, [key]: filters[key] === value ? null : value };
}

function inBucket(payCents: number | null, bucketId: PayBucketId): boolean {
  if (payCents === null) return false;
  const bucket = PAY_BUCKETS.find((candidate) => candidate.id === bucketId);
  if (!bucket) return false;
  return payCents >= bucket.minCents && (bucket.belowCents === null || payCents < bucket.belowCents);
}

export function matchesFilters({ offer }: OfferListItem, filters: BoardFilters): boolean {
  if (
    filters.format !== null &&
    !offer.deliverables.some((row) => row.format.toLowerCase() === filters.format?.toLowerCase())
  ) {
    return false;
  }
  if (filters.pay !== null && !inBucket(offer.payCents, filters.pay)) return false;
  if (filters.objective !== null && offer.objective !== filters.objective) return false;
  if (filters.rights !== null && offer.usageRights !== filters.rights) return false;
  return true;
}

export function formatsOf(items: readonly OfferListItem[]): string[] {
  const seen = new Map<string, string>();
  for (const { offer } of items) {
    for (const row of offer.deliverables) {
      const key = row.format.toLowerCase();
      if (!seen.has(key)) seen.set(key, row.format);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

// The board lists live and full offers: newest first, full ones last (PRD US-03). Ended offers are off the board.
export function listBoard(items: readonly OfferListItem[], filters: BoardFilters): OfferListItem[] {
  return items
    .filter(({ offer }) => offer.status === "live" || offer.status === "full")
    .filter((item) => matchesFilters(item, filters))
    .sort((a, b) => {
      const fullA = a.offer.status === "full" ? 1 : 0;
      const fullB = b.offer.status === "full" ? 1 : 0;
      if (fullA !== fullB) return fullA - fullB;
      if (a.publishedAt !== b.publishedAt) return a.publishedAt < b.publishedAt ? 1 : -1;
      return a.offer.slug.localeCompare(b.offer.slug);
    });
}

export const MIN_LIVE_OFFERS_FOR_RANGE = 3; // FES-001 section 17.12

// "Offers pay {min} to {max}": only from currently live offers, hidden below three (never one data point).
export function payRange(items: readonly OfferListItem[]): { minCents: number; maxCents: number } | null {
  const pays = items
    .filter(({ offer }) => offer.status === "live")
    .map(({ offer }) => offer.payCents)
    .filter((cents): cents is number => cents !== null);
  if (pays.length < MIN_LIVE_OFFERS_FOR_RANGE) return null;
  return { minCents: Math.min(...pays), maxCents: Math.max(...pays) };
}
