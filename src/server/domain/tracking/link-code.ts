// A link code is a readable slug of 3 to 40 lower-case letters, digits and hyphens, not starting
// with a hyphen (PRD US-07, and the CHECK on tracking_links.code). Lookup is case-insensitive
// (PRD 10.8.1 step 1), so the code is lower-cased before it is used. Null means it cannot be a
// code, and nothing is looked up.
const LINK_CODE = /^[a-z0-9][a-z0-9-]{2,39}$/;

// Codes the product itself uses as /try/{code} paths: the sample link page (PRD 7.4.7) and the
// uptime check (PRD 11, UptimeRobot on /try/healthcheck). No creator link may ever take one, and
// a request for one is never looked up as a link.
export const RESERVED_LINK_CODES: readonly string[] = ["preview", "healthcheck"];

export function isReservedLinkCode(code: string): boolean {
  return RESERVED_LINK_CODES.includes(code.toLowerCase());
}

export function normalizeLinkCode(raw: string): string | null {
  const code = raw.toLowerCase();
  if (isReservedLinkCode(code)) return null;
  return LINK_CODE.test(code) ? code : null;
}

const MAX_CODE_LENGTH = 40;

// Builds a code from readable parts (PRD US-07: the creator's handle plus the product) and a short
// random suffix that makes it unique. The result always satisfies the CHECK on tracking_links.code
// and is never reserved. Pure: the caller supplies the suffix and retries with a new one on a
// unique violation.
export function makeLinkCode(parts: readonly string[], suffix: string): string {
  const slug = (value: string) =>
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const tail = slug(suffix).slice(0, 8) || "x";
  const head = parts.map(slug).filter((part) => part !== "").join("-");
  const room = MAX_CODE_LENGTH - tail.length - 1;
  const trimmed = head.slice(0, Math.max(room, 0)).replace(/-+$/, "");
  const code = trimmed === "" ? `link-${tail}` : `${trimmed}-${tail}`;
  // The suffix keeps it from equalling a reserved word, but the check is the guarantee.
  return normalizeLinkCode(code) ?? `link-${tail}`;
}
