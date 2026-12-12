import { RECEIPT_COPY as copy } from "@/components/copy/receipts";
import { fillCopy } from "@/components/copy/fill-copy";
import { BRAND } from "@/config/brand";
import { formatCents } from "@/components/money/currency";
import {
  privateReceiptReplySchema,
  publicReceiptReplySchema,
  type EvidenceSource,
  type FeedbackQuestion,
  type NoReceipt,
  type PrivateReceipt,
  type PublicReceipt,
  type ReceiptData,
  type ResultKind,
} from "./contract";

export type Role = "founder" | "creator";

// Every state of the receipt screens: what the server said, as something to draw.
export type ReceiptScreen =
  | { state: "loading" }
  | { state: "issued"; data: PrivateReceipt }
  | { state: "none"; role: Role; reason: NoReceipt["reason"] }
  | { state: "public"; data: PublicReceipt }
  | { state: "withdrawn" } // an operator voided a receipt that was public
  | { state: "not_found" } // unknown id and "not public" are one answer
  | { state: "permission"; reason: "signed_out" | "not_yours" }
  | { state: "error" };

// GET /api/v1/deals/{dealId}/receipt
export function privateScreenFrom(status: number, body: unknown): ReceiptScreen {
  if (status === 401) return { state: "permission", reason: "signed_out" };
  if (status === 403 || status === 404) return { state: "permission", reason: "not_yours" };
  if (status !== 200) return { state: "error" };
  const parsed = privateReceiptReplySchema.safeParse(body);
  if (!parsed.success) return { state: "error" };
  return parsed.data.state === "issued" ? { state: "issued", data: parsed.data } : { state: "none", role: parsed.data.viewer_role, reason: parsed.data.reason };
}

// GET /api/v1/receipts/public/{id}: any 404 is the one not-found screen; a malformed reply is an error, never a guess.
export function publicScreenFrom(status: number, body: unknown): ReceiptScreen {
  if (status === 404) return { state: "not_found" };
  if (status !== 200) return { state: "error" };
  const parsed = publicReceiptReplySchema.safeParse(body);
  if (!parsed.success) return { state: "error" };
  return parsed.data.state === "withdrawn" ? { state: "withdrawn" } : { state: "public", data: parsed.data };
}

const RESULT_LABEL: Record<ResultKind, string> = {
  views: copy["rc.views"],
  clicks: copy["rc.clicks"],
  signups: copy["rc.signups"],
  customers: copy["rc.customers"],
  revenue_cents: copy["rc.revenue"],
};

const SOURCE_LABEL: Record<EvidenceSource, string> = {
  link_page: copy["rc.source.link_page"],
  pixel: copy["rc.source.pixel"],
  server_event: copy["rc.source.server_event"],
  stripe: copy["rc.source.stripe"],
  youtube_api: copy["rc.source.youtube_api"],
  creator_reported: copy["rc.source.creator_reported"],
};

export type ResultLine = { kind: ResultKind; label: string; value: string; source: string };

// A number never appears without its source (PRD 9.3.1). Revenue is cents and goes through the money formatter.
export function resultLines(receipt: ReceiptData): ResultLine[] {
  return receipt.results.map((row) => ({
    kind: row.kind,
    label: RESULT_LABEL[row.kind],
    value: row.kind === "revenue_cents" ? formatCents(row.value) : row.value.toLocaleString("en-US"),
    source: SOURCE_LABEL[row.source],
  }));
}

export const creatorLabel = (receipt: ReceiptData): string => receipt.creator_name ?? copy["rc.creator.unnamed"];

// Social text never carries a number the receipt does not hold (FES-001 17.5).
export function socialText(role: Role | "public", receipt: ReceiptData, url: string): string {
  const values = { startup: receipt.startup_name, url, creator: creatorLabel(receipt), brand: BRAND.name };
  if (role === "creator") return fillCopy(copy["rc.share.post.creator"], { ...values, n: receipt.deliverables.approved });
  const signups = receipt.results.find((row) => row.kind === "signups");
  if (role === "founder" && signups && receipt.creator_name) return fillCopy(copy["rc.share.post.founder"], { ...values, n: signups.value });
  return fillCopy(copy["rc.share.post.generic"], values);
}

export type ShareColors = { paper: string; ink: string; muted: string };

function escapeXml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

// The downloadable card, built from the receipt itself. A file cannot use CSS, so the colours are the design tokens'
// computed values, passed in at download time. Money shows only when the receipt carries an amount and the person did
// not hide amounts.
export function shareCardSvg(receipt: ReceiptData, colors: ShareColors, hideAmounts: boolean): string {
  const amount = !hideAmounts && receipt.amount_cents !== null ? formatCents(receipt.amount_cents) : "";
  const lines = resultLines(receipt)
    .filter((row) => row.kind !== "revenue_cents" || !hideAmounts)
    .slice(0, 3)
    .map((row, index) => `<text x="72" y="${330 + index * 44}" font-family="sans-serif" font-size="25" fill="${colors.ink}">${escapeXml(`${row.value} ${row.label.toLowerCase()} · ${row.source}`)}</text>`)
    .join("");
  const parties = `${creatorLabel(receipt)} · ${fillCopy(copy["rc.deliverables.count"], { approved: receipt.deliverables.approved, total: receipt.deliverables.total })}`;
  const confirmed = fillCopy(receipt.creator_name ? copy["rc.confirmed"] : copy["rc.confirmed.unnamed"], { creator: receipt.creator_name ?? "", date: receipt.confirmed_by_creator_on });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">`,
    `<rect width="1200" height="630" rx="24" fill="${colors.paper}"/>`,
    `<text x="72" y="96" font-family="sans-serif" font-size="24" fill="${colors.muted}">${escapeXml(BRAND.name)} · ${escapeXml(copy["rc.title"])}</text>`,
    `<text x="72" y="190" font-family="sans-serif" font-size="52" font-weight="700" fill="${colors.ink}">${escapeXml(receipt.startup_name)}</text>`,
    `<text x="72" y="250" font-family="sans-serif" font-size="28" fill="${colors.ink}">${escapeXml(parties)}</text>`,
    lines,
    amount ? `<text x="72" y="500" font-family="sans-serif" font-size="40" font-weight="700" fill="${colors.ink}">${escapeXml(amount)}</text>` : "",
    `<text x="72" y="580" font-family="sans-serif" font-size="20" fill="${colors.muted}">${escapeXml(confirmed)}</text>`,
    `</svg>`,
  ].join("");
}

export const FEEDBACK_BY_ROLE: Record<Role, readonly FeedbackQuestion[]> = {
  founder: ["delivered", "easy", "rebook"],
  creator: ["paid", "clear", "again"],
};
