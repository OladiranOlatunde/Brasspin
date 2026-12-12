import { z } from "zod";

// Input of POST /deals/{id}/statement/mark-paid (PRD US-11, 10.6.4; founder ruling 3 of 7 December
// 2026). Pure. The amount is recorded as given: no summing, no correction (ruling 2).

export const PAYMENT_METHODS = ["PayPal", "Wise", "bank", "Stripe", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const REFERENCE_MIN = 1;
export const REFERENCE_MAX = 100;
// payment_confirmations.amount_cents is a 4-byte integer column.
export const AMOUNT_CENTS_MAX = 2_147_483_647;

// Control characters (Cc) and invisible format characters (Cf, such as bidi overrides and zero-width
// spaces) are removed; then the ends are trimmed. What is stored is what a person can see.
const UNSEEN = /[\p{Cc}\p{Cf}]/gu;
export function sanitizeReference(value: string): string {
  return value.replace(UNSEEN, "").trim();
}

const methodSchema = z
  .string("Choose how you paid.")
  .transform((value) => PAYMENT_METHODS.find((method) => method.toLowerCase() === value.trim().toLowerCase()))
  .pipe(z.enum(PAYMENT_METHODS, "Choose PayPal, Wise, bank, Stripe or other."));

export const markPaidSchema = z.strictObject({
  method: methodSchema,
  reference: z
    .string("Enter the payment reference.")
    .transform(sanitizeReference)
    .pipe(
      z
        .string()
        .min(REFERENCE_MIN, "Enter the payment reference.")
        .refine((value) => [...value].length <= REFERENCE_MAX, `Keep the reference to ${REFERENCE_MAX} characters.`),
    ),
  amount_cents: z
    .number("Enter the amount you paid.")
    .int("The amount must be a whole number of cents.")
    .min(1, "The amount must be more than zero.")
    .max(AMOUNT_CENTS_MAX, "That amount is too large."),
});

export type MarkPaidInput = z.infer<typeof markPaidSchema>;
