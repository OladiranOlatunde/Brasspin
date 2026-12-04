// A link code is a readable slug of 3 to 40 lower-case letters, digits and hyphens, not starting
// with a hyphen (PRD US-07, and the CHECK on tracking_links.code). Lookup is case-insensitive
// (PRD 10.8.1 step 1), so the code is lower-cased before it is used. Null means it cannot be a
// code, and nothing is looked up.
const LINK_CODE = /^[a-z0-9][a-z0-9-]{2,39}$/;

export function normalizeLinkCode(raw: string): string | null {
  const code = raw.toLowerCase();
  return LINK_CODE.test(code) ? code : null;
}
