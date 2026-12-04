import type { HeaderReader } from "@/server/domain/tracking/classify";

// The visitor's address, used only to make a daily-salted hash (PRD 10.8.1 step 3); it is never
// stored. On Vercel the platform sets x-vercel-forwarded-for and overwrites x-forwarded-for, so
// a visitor cannot choose their own value. Elsewhere those headers could be forged, which would
// only let a visitor look like several visitors, so the click is counted as unique more often
// (an assumption about the host, see the PR). Empty when no header is present.
const MAX_LENGTH = 64;

export function clientIp(headers: HeaderReader): string {
  const forwarded = headers.get("x-vercel-forwarded-for") ?? headers.get("x-forwarded-for") ?? headers.get("x-real-ip");
  const first = forwarded?.split(",")[0]?.trim() ?? "";
  return first.slice(0, MAX_LENGTH);
}
