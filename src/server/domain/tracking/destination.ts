// The outbound redirect contract (PRD 7.4.4, 10.8.1 step 6). Pure.
//
// Location = the founder's stored destination + bp_ref, and the UTM parameters. The destination
// is the only thing the redirect ever points at: nothing from the request can change where it
// goes (no open redirect). It is re-checked here even though it was validated when stored, so a
// bad row can never send a visitor to a `javascript:` or credentialed URL (AGENTS.md 6).

import { BRAND } from "@/config/brand";

// PRD 7.4.4 names the source after the product. The name lives in one place (AGENTS.md), so the
// value follows it: lower case, as the PRD writes it.
export const UTM_SOURCE = BRAND.name.toLowerCase();

export type DestinationInput = {
  destinationUrl: string;
  // Null for a visit that is not counted (a crawler or preview): such a visit gets no token.
  clickToken: string | null;
  offerSlug: string;
  linkCode: string;
};

// Returns null when the stored destination is not an https URL without credentials and with a
// dotted host. Any `bp_ref` or `utm_*` already in the destination is replaced, so a founder's URL
// cannot pre-set the token or the source.
export function buildDestinationUrl(input: DestinationInput): string | null {
  let url: URL;
  try {
    url = new URL(input.destinationUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "" || !url.hostname.includes(".")) {
    return null;
  }
  if (input.clickToken !== null) url.searchParams.set("bp_ref", input.clickToken);
  url.searchParams.set("utm_source", UTM_SOURCE);
  url.searchParams.set("utm_medium", "creator");
  url.searchParams.set("utm_campaign", input.offerSlug);
  url.searchParams.set("utm_content", input.linkCode);
  return url.toString();
}
