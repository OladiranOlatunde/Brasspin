import { z } from "zod";
import { httpsUrl } from "@/server/domain/offer-input";
import { slugify } from "@/server/offers/slug";

// Body of PUT /api/v1/startups/me (PRD 10.6.2, F-02). Strict: a key that is not listed is
// rejected, so a client can never set the slug, the owner, the founding number or the id.
// The logo is not here: it needs the presigned upload flow (F-02 "logo <= 1 MB"), which
// does not exist yet. Limits mirror the CHECK constraints (PRD 10.4.2).

// Postgres char_length counts code points, so the schema does too. A JS string length would
// accept a one-emoji name (length 2) that the database rejects as 1.
const codePoints = (value: string) => [...value].length;
const hasControlCharacter = (value: string) => /\p{Cc}/u.test(value);

const NAME_MIN = 2;
const NAME_MAX = 80;
const PITCH_MAX = 120;

const blankToNull = (value: string | null | undefined): string | null => {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

export const putStartupSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .refine((value) => codePoints(value) >= NAME_MIN, `Name must be at least ${NAME_MIN} characters.`)
    .refine((value) => codePoints(value) <= NAME_MAX, `Name must be at most ${NAME_MAX} characters.`)
    .refine((value) => !hasControlCharacter(value), "Name cannot contain control characters."),
  website_url: httpsUrl,
  pitch: z
    .string()
    .nullish()
    .transform(blankToNull)
    .pipe(
      z
        .string()
        .refine((value) => codePoints(value) <= PITCH_MAX, `One-liner must be at most ${PITCH_MAX} characters.`)
        .refine((value) => !hasControlCharacter(value), "One-liner cannot contain control characters.")
        .nullable(),
    ),
  country: z
    .string()
    .nullish()
    .transform(blankToNull)
    .pipe(z.string().regex(/^[A-Z]{2}$/, "Country must be a two-letter code such as US.").nullable()),
});

export type PutStartupInput = z.infer<typeof putStartupSchema>;

// The part of the public slug that comes from the name. The service adds a suffix if it is taken.
export function startupSlugBase(name: string): string {
  return slugify(name, "startup");
}
