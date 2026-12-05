import { z } from "zod";
import { MAX_ANGLE_CARDS, MAX_AUDIENCE_COUNTRIES, MAX_CREATOR_FORMATS, MAX_WORK_LINKS } from "@/config/constants";
import { ACTIVE_DEALS_BANDS, SOCIAL_PLATFORMS, USES_PRODUCT_ANSWERS } from "@/server/domain/enums";
import { httpsUrl } from "@/server/domain/offer-input";

// Bodies of POST /api/v1/offers/{id}/applications and POST /api/v1/applications/{id}/accept
// (PRD 10.6.3, US-04, US-05). Strict: a key that is not listed is rejected, so a client can never
// set status, creator_id, offer_id, social_account_id or decided_at. Limits mirror the CHECK
// constraints on `applications` (PRD 10.4.2). Text is counted in code points, as Postgres
// char_length does, so a long emoji string is a 422 and not a database error.

const codePoints = (value: string) => [...value].length;
// Printable text and ordinary line breaks only.
const hasControlCharacter = (value: string) => /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);

const blankToNull = (value: string | null | undefined): string | null => {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

const text = (label: string, max: number) =>
  z
    .string()
    .refine((value) => codePoints(value) <= max, `${label} must be at most ${max} characters.`)
    .refine((value) => !hasControlCharacter(value), `${label} cannot contain control characters.`);

const optionalText = (label: string, max: number) =>
  z.string().nullish().transform(blankToNull).pipe(text(label, max).nullable());

export const applyInputSchema = z.strictObject({
  // "Why I'm a fit", at most 500.
  pitch: z
    .string()
    .trim()
    .refine((value) => codePoints(value) >= 1, "Tell the founder why you are a fit.")
    .pipe(text("Pitch", 500)),
  uses_product: z.enum(USES_PRODUCT_ANSWERS),
  uses_note: optionalText("Note", 200),
  // "One or more links to my work". https only: they are shown to the founder as links.
  work_links: z.array(httpsUrl).min(1, "Add at least one link to your work.").max(MAX_WORK_LINKS),
  platform: z.enum(SOCIAL_PLATFORMS),
  // "My channel/handle for the platform". Stored on social_accounts as self-reported. A leading @
  // is dropped and the case is folded so one handle cannot be claimed twice by spelling.
  handle: z
    .string()
    .trim()
    .transform((value) => value.replace(/^@+/, "").toLowerCase())
    .pipe(z.string().regex(/^[a-z0-9._-]{1,64}$/, "Enter your handle: letters, numbers, dots, dashes and underscores.")),
  // Which of the founder's angle cards the creator would take; null (or absent) is "my own".
  // Whether the index exists on this offer is checked against the offer, not here.
  angle_index: z.number().int().min(0).max(MAX_ANGLE_CARDS - 1).nullish().transform((value) => value ?? null),
  // "Formats I produce" (multi-select) and "Top audience countries" (up to 3, self-reported): both
  // optional and both stored on the creator's profile.
  formats: z
    .array(z.string().trim().min(1, "A format cannot be empty.").max(40))
    .max(MAX_CREATOR_FORMATS)
    .refine((list) => new Set(list.map((item) => item.toLowerCase())).size === list.length, "List each format once.")
    .nullish()
    .transform((value) => value ?? []),
  audience_countries: z
    .array(z.string().trim().toUpperCase().pipe(z.string().regex(/^[A-Z]{2}$/, "Use a two-letter country code.")))
    .max(MAX_AUDIENCE_COUNTRIES)
    .refine((list) => new Set(list).size === list.length, "List each country once.")
    .nullish()
    .transform((value) => value ?? []),
  active_deals_self_reported: z.enum(ACTIVE_DEALS_BANDS).nullish().transform((value) => value ?? null),
  // "In one sentence: what does this product do and who is it for?" Optional, never scored.
  comprehension_note: optionalText("Answer", 200),
  // Only used on a creator's first application, when the profile is created (US-04 "Profile is
  // created"). Needed because a magic-link account has no name, and an email must never become a
  // public display name.
  display_name: z
    .string()
    .nullish()
    .transform(blankToNull)
    .pipe(
      z
        .string()
        .refine((value) => codePoints(value) >= 2, "Display name must be at least 2 characters.")
        .refine((value) => codePoints(value) <= 60, "Display name must be at most 60 characters.")
        .refine((value) => !hasControlCharacter(value) && !/[\r\n]/.test(value), "Display name cannot contain line breaks.")
        .nullable(),
    ),
  // The under-18 attestation, "checkbox at first application" (US-04 edge case).
  adult_attested: z.boolean().optional(),
});

export type ApplyInput = z.infer<typeof applyInputSchema>;

// A per-creator promotion code the founder made (for example in Stripe), recorded on the deal.
// Letters, digits, hyphen and underscore, 2 to 40 characters. The PRD gives no format.
const PROMO_CODE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,39}$/;

export const acceptInputSchema = z.strictObject({
  promo_code: z
    .string()
    .nullish()
    .transform(blankToNull)
    .pipe(z.string().regex(PROMO_CODE, "A promo code uses letters, digits, hyphens and underscores (2 to 40 characters).").nullable()),
});

export type AcceptInput = z.infer<typeof acceptInputSchema>;
