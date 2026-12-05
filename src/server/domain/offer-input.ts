import { z } from "zod";
import { isIP } from "node:net";
import { MAX_ANGLE_CARDS, MAX_SLOTS_PER_OFFER } from "@/config/constants";
import {
  COMMERCIAL_SOURCES,
  DELIVERABLE_TYPES,
  LINK_MODES,
  MEASUREMENT_DAY_OPTIONS,
  OBJECTIVES,
  SOCIAL_PLATFORMS,
} from "@/server/domain/enums";
import { termsSchema } from "@/server/domain/terms";

// Body of POST /api/v1/offers (PRD 10.6.3). Strict: a key that is not listed is rejected,
// so a client can never set status, slug, startup_id, slots_filled, listing dates or the
// founding flag. Limits mirror the CHECK constraints in the schema (PRD 10.4.2).

// https only, no credentials, no bare host. The link page redirects to this URL, so a
// `javascript:` or `data:` scheme must never be storable (AGENTS.md 6).
export const httpsUrl = z
  .string()
  .max(2048)
  .refine((value) => {
    try {
      if (!/^https:\/\/[^/]/i.test(value) || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return false;
      const url = new URL(value);
      return url.protocol === "https:" && url.username === "" && url.password === "" && url.hostname.includes(".") && !isIP(url.hostname) && !url.hostname.startsWith("[") && url.hostname.toLowerCase().replace(/\.$/, "") !== "localhost" && !/\.(local|internal|localhost|lan|home|test|invalid)\.?$/i.test(url.hostname);
    } catch {
      return false;
    }
  }, "Must be a full https:// URL without a username or password.");

const shortText = (max: number) => z.string().max(max);

// Assumed limits, not in the PRD: bounded so a request cannot be abused as free storage.
const tags = z.array(z.string().trim().min(1).max(40)).max(20);

const measurementDays = z.literal([...MEASUREMENT_DAY_OPTIONS]);

export const createOfferSchema = z.strictObject({
  title: z.string().trim().min(5).max(100),
  product_url: httpsUrl,
  objective: z.enum(OBJECTIVES),
  deliverable_type: z.enum(DELIVERABLE_TYPES),
  platforms: z.array(z.enum(SOCIAL_PLATFORMS)).min(1).refine((list) => new Set(list).size === list.length, {
    message: "List each platform once.",
  }),
  audience_problem: shortText(600),
  must_show: shortText(400),
  no_go: shortText(400),
  angle_cards: z
    .array(
      z.strictObject({
        hook: z.string().trim().min(1).max(200),
        reference_url: httpsUrl.nullable(),
      }),
    )
    .max(MAX_ANGLE_CARDS)
    .default([]),
  content_formats: tags.default([]),
  target_regions: tags.default([]),
  target_languages: tags.default([]),
  min_followers: z.int().nonnegative().nullable().default(null),
  follower_min_is_required: z.boolean().default(false),
  beginner_friendly: z.boolean().default(false),
  usage_rights: z.strictObject({
    organic_repost: z.boolean(),
    paid_ads_days: z.int().nonnegative(),
    spark_code: z.boolean(),
    cross_post: z.boolean(),
    collab_post: z.boolean(),
  }),
  terms: termsSchema,
  measurement_days: measurementDays.default(14),
  attribution_days: measurementDays.default(14),
  slots_total: z.int().min(1).max(MAX_SLOTS_PER_OFFER),
  // Accepted because the PRD contract lists it, but there is no column to store it in
  // (OQ-14). It is validated and then discarded; see the PR description.
  deliverable_schedule: z
    .array(z.strictObject({ seq: z.int().min(1), due_at: z.iso.datetime() }))
    .refine((rows) => new Set(rows.map((row) => row.seq)).size === rows.length, {
      message: "Each deliverable number may appear once.",
    })
    .optional(),
  require_draft_link: z.boolean().default(false),
  link_mode: z.enum(LINK_MODES).default("wrapper"),
  commercial_source: z.enum(COMMERCIAL_SOURCES).nullable().default(null),
});

export type CreateOfferInput = z.infer<typeof createOfferSchema>;

export type ValidationDetail = { field: string; rule: string; message: string };

const RULE_BY_CODE: Record<string, string> = {
  too_small: "min",
  too_big: "max",
  invalid_type: "type",
  invalid_value: "enum",
  invalid_format: "format",
  invalid_union: "enum",
  unrecognized_keys: "unknown_field",
  custom: "invalid",
};

// Zod issues in the PRD error shape: details: [{ field, rule }] (PRD 10.6.1).
export function issuesToDetails(error: z.ZodError): ValidationDetail[] {
  const details: ValidationDetail[] = [];
  for (const issue of error.issues) {
    const base = issue.path.map(String).join(".");
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        details.push({ field: base ? `${base}.${key}` : key, rule: "unknown_field", message: `${key} is not allowed.` });
      }
      continue;
    }
    details.push({ field: base, rule: RULE_BY_CODE[issue.code] ?? "invalid", message: issue.message });
  }
  return details;
}
