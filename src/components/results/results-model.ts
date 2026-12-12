import { formatDay } from "@/components/offers/format-day";
import type { CreatorRow, Level, Results, Source, Stage } from "./results-contract";

// Pure rules the results screen draws from. Nothing here works out money; amounts are the server's integer cents.

// Whole tenths of a percent by integer maths, and nothing when either side is under 50 (too few to state a rate).
export function stepRate(current: number, previous: number): string | null {
  if (current < 50 || previous < 50) return null;
  const tenths = Math.round((current * 1000) / previous);
  return `${Math.trunc(tenths / 10)}.${tenths % 10}%`;
}

// The source kind a stage or number carries. "verified" is claimed only when the contract says so.
export type SourceKind = "verified" | "link_page" | "reported";

export function sourceKind(source: Source, verified: boolean): SourceKind {
  if (source === "creator_reported") return "reported";
  if (source === "link_page") return "link_page";
  return verified ? "verified" : "reported";
}

// A view count is a platform number only from the YouTube API and only when verified. Every other source's views are
// shown as reported by the creator, never as a platform number.
export function viewsDisplay(row: Pick<CreatorRow, "views" | "views_source" | "views_verified">): { value: number | null; kind: "verified" | "reported" } {
  if (row.views === null) return { value: null, kind: "reported" };
  const verified = row.views_source === "youtube_api" && row.views_verified;
  return { value: row.views, kind: verified ? "verified" : "reported" };
}

export function stageOf(results: Results, level: Level): Stage | undefined {
  return results.stages.find((stage) => stage.level === level);
}

// "Mon 7 Dec 2026, 09:30 UTC": an absolute stamp with no locale or zone to disagree between server and browser.
export function formatStamp(iso: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(iso);
  return match ? `${formatDay(match[1]!)}, ${match[2]} UTC` : iso;
}

// The snippet a founder pastes: the public site key and the script address only. Anything that does not look like a key
// or an https address yields no snippet, so a bad server value can never put markup or a secret into the copied text.
export function buildSnippet(input: { site_key: string | null; script_url: string | null }): string | null {
  const { site_key: key, script_url: url } = input;
  if (key === null || url === null) return null;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(key)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username !== "" || parsed.password !== "" || /["'<>\s]/.test(url)) return null;
  } catch {
    return null;
  }
  return `<script async src="${url}" data-site="${key}"></script>`;
}

// Each stage's step rate against the stage before it. The commercial stage has none.
export function stepRates(results: Results): Partial<Record<Level, string>> {
  const out: Partial<Record<Level, string>> = {};
  const order: Level[] = ["content", "engagement", "traffic", "acquisition"];
  for (let i = 1; i < order.length; i += 1) {
    const current = stageOf(results, order[i]!);
    const previous = stageOf(results, order[i - 1]!);
    if (!current || !previous) continue;
    const rate = stepRate(current.count, previous.count);
    if (rate) out[order[i]!] = rate;
  }
  return out;
}
