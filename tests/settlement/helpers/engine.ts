import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

function listTypeScriptFiles(directory: string, found: string[]): string[] {
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".next") listTypeScriptFiles(full, found);
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      found.push(full);
    }
  }
  return found;
}

function readSourceFiles(): Array<{ path: string; text: string }> {
  return listTypeScriptFiles(join(REPO_ROOT, "src"), []).map((full) => ({
    path: relative(REPO_ROOT, full).split(sep).join("/"),
    text: readFileSync(full, "utf8"),
  }));
}

/**
 * The public contract of the settlement engine, restated from PRD section 10.7 and Appendix E ("behaviour is defined by
 * 10.7 and this file"). These are the shapes the tests build inputs from. When the backend lane lands the engine, the
 * types here should be replaced by imports from it so drift becomes a compile error.
 */

export type Verification = "verified" | "creator_reported";
export type Platform = "youtube" | "tiktok" | "instagram" | "x" | "other";

export interface ViewTier {
  thresholdViews: number;
  amountCents: number;
}

export interface MilestoneTier {
  threshold: number;
  amountCents: number;
}

export interface Terms {
  currency: "USD";
  deliverablesTotal: number;
  baseCents: number;
  totalCapCents: number;
  bonus: {
    capCents: number;
    views?: { mode: "best_deliverable_only" | "per_deliverable"; minViewsGate: number; tiers: ViewTier[] };
    conversions?: { event: "signup" | "trial" | "purchase"; perConversionCents: number; maxPaidConversions: number };
    customers?: { tiers: MilestoneTier[] };
    revenue?: { tiers: MilestoneTier[] };
  };
}

export interface PostMetric {
  platform: Platform;
  views: number;
  verification: Verification;
}

export interface DeliverableMetrics {
  deliverableId: string;
  approved: boolean;
  posts: PostMetric[];
}

export interface Metrics {
  deliverables: DeliverableMetrics[];
  conversions: { verified: number; creatorReported: number };
  paidCustomers?: number;
  netRevenueCents?: number;
}

export interface Decision {
  acceptCreatorReported: boolean;
}

export type LineCode =
  | "BASE"
  | "VIEW_BONUS"
  | "CONVERSION_BONUS"
  | "CUSTOMER_BONUS"
  | "REVENUE_BONUS"
  | "BONUS_CAP_ADJUSTMENT"
  | "TOTAL_CAP_ADJUSTMENT";

export interface Line {
  code: LineCode;
  label: string;
  cents: number;
}

export interface Settlement {
  lines: Line[];
  baseCents: number;
  bonusCents: number;
  totalCents: number;
  excludedCreatorReportedWouldAddCents: number;
  inputsHash: string;
}

export interface LadderProgress {
  ladder: "views" | "customers" | "revenue";
  current: number;
  reachedTierIndex: number;
  reachedAmountCents: number;
  nextThreshold: number | null;
  remainingToNext: number | null;
  nextAmountCents: number | null;
}

export interface SettlementEngine {
  computeSettlement(terms: Terms, metrics: Metrics, decision: Decision): Settlement;
  validateTerms(terms: Terms): string[];
  escalatorProgress(terms: Terms, metrics: Metrics, acceptCreatorReported: boolean): LadderProgress[];
}

function isEngine(candidate: unknown): candidate is SettlementEngine {
  if (typeof candidate !== "object" || candidate === null) return false;
  const record = candidate as Record<string, unknown>;
  return (
    typeof record.computeSettlement === "function" &&
    typeof record.validateTerms === "function" &&
    typeof record.escalatorProgress === "function"
  );
}

/**
 * The engine's path is not settled (docs/architecture/open-questions.md OQ-30 lists three), so the engine is found by
 * content: the one non-test file under src/ that exports computeSettlement. Returns null while no engine exists.
 */
export async function loadEngine(): Promise<{ engine: SettlementEngine; path: string } | null> {
  const candidates = readSourceFiles().filter(
    (file) => !file.path.endsWith(".test.ts") && /export\s+function\s+computeSettlement\b/.test(file.text),
  );
  if (candidates.length === 0) return null;
  if (candidates.length > 1) {
    throw new Error(
      `More than one settlement implementation found (AGENTS.md section 4.3 allows one): ${candidates
        .map((file) => file.path)
        .join(", ")}`,
    );
  }
  const found = candidates[0];
  if (!found) return null;
  const imported: unknown = await import(/* @vite-ignore */ pathToFileURL(join(REPO_ROOT, found.path)).href);
  if (!isEngine(imported)) {
    throw new Error(`${found.path} exports computeSettlement but not the full engine contract (validateTerms, escalatorProgress)`);
  }
  return { engine: imported, path: found.path };
}
