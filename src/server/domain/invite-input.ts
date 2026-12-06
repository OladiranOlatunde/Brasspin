import { z } from "zod";
import { acceptInputSchema, applyInputSchema } from "@/server/domain/application-input";

// Inputs of the invite endpoints (ADR-034, proposed). Pure.

const NOTE_MAX = 500;

export const createInviteSchema = z.strictObject({
  email: z.string().trim().max(254, "That address is too long.").pipe(z.email("Enter a valid email address.")),
  // "A note to the creator" (deals.founder_note allows 500 characters).
  note: z
    .string()
    .nullish()
    .transform((value) => {
      const trimmed = value?.trim() ?? "";
      return trimmed === "" ? null : trimmed;
    })
    .pipe(z.string().max(NOTE_MAX, `Keep the note to ${NOTE_MAX} characters.`).nullable()),
  // Required when the offer uses a promo code per creator; the same rule as accepting an application.
  promo_code: acceptInputSchema.shape.promo_code,
});

// Only used when the signed-in user has no creator profile yet (the same two fields an application asks for).
export const acceptInviteSchema = z.strictObject({
  display_name: applyInputSchema.shape.display_name,
  adult_attested: z.boolean().optional(),
});

export const emptyInviteInputSchema = z.strictObject({});

export type CreateInviteInput = z.infer<typeof createInviteSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
