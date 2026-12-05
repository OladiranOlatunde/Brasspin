// R3 (ADR-004): eleven offer columns are nullable while the offer is a draft, and required once it
// is anything else. The database enforces that with `offers_published_complete_check`. This is the
// same list for the publish transition, so an incomplete draft gets a plain answer naming what is
// missing, not a constraint error from the database. Pure.

export const REQUIRED_TO_PUBLISH = [
  ["title", "title"],
  ["productUrl", "product_url"],
  ["objective", "objective"],
  ["deliverableType", "deliverable_type"],
  ["audienceProblem", "audience_problem"],
  ["mustShow", "must_show"],
  ["noGo", "no_go"],
  ["platforms", "platforms"],
  ["usageRights", "usage_rights"],
  ["terms", "terms"],
  ["slotsTotal", "slots_total"],
] as const;

type Key = (typeof REQUIRED_TO_PUBLISH)[number][0];

// The API names (snake_case) of the required fields that are still null.
export function missingToPublish(offer: Record<Key, unknown>): string[] {
  return REQUIRED_TO_PUBLISH.filter(([key]) => offer[key] === null || offer[key] === undefined).map(([, name]) => name);
}
