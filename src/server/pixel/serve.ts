import { createHash } from "node:crypto";
import { PIXEL_SCRIPT_MAX_AGE_SECONDS, PIXEL_SCRIPT_STALE_WHILE_REVALIDATE_SECONDS } from "@/config/constants";
import { PIXEL_SCRIPT } from "@/server/pixel/script";

// GET /p.js. The URL is the one in every founder's install snippet (PRD 10.8.2), so it is not versioned and
// not immutable: a fix has to reach installed sites. Decision: public, max-age 1 hour, stale-while-revalidate
// 1 day, and a strong ETag (SHA-256 of the body) so a revalidation is a 304 with no body.
//
// The response never carries Set-Cookie (L-04), and nothing on it varies by visitor, so a shared cache may hold it.

export const PIXEL_SCRIPT_ETAG = `"${createHash("sha256").update(PIXEL_SCRIPT).digest("base64url").slice(0, 32)}"`;

const HEADERS = {
  "content-type": "application/javascript; charset=utf-8",
  "cache-control": `public, max-age=${PIXEL_SCRIPT_MAX_AGE_SECONDS}, stale-while-revalidate=${PIXEL_SCRIPT_STALE_WHILE_REVALIDATE_SECONDS}`,
  etag: PIXEL_SCRIPT_ETAG,
  "x-content-type-options": "nosniff",
  // The script is loaded by other sites' pages.
  "cross-origin-resource-policy": "cross-origin",
} as const;

const matches = (header: string | null) =>
  header !== null &&
  (header.trim() === "*" || header.split(",").some((tag) => tag.trim().replace(/^W\//, "") === PIXEL_SCRIPT_ETAG));

export function servePixelScript(request: Request): Response {
  if (matches(request.headers.get("if-none-match"))) return new Response(null, { status: 304, headers: HEADERS });
  return new Response(request.method === "HEAD" ? null : PIXEL_SCRIPT, { status: 200, headers: HEADERS });
}
