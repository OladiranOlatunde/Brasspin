import { z } from "zod";
import { DISPUTE_NOTE_MAX_CHARS } from "@/config/constants";

// Body of POST /deals/{id}/dispute (PRD 10.5.3; backend-1 slice 7). Pure.

export const DISPUTE_REASONS = ["not_received", "wrong_amount", "other"] as const;
export type DisputeReason = (typeof DISPUTE_REASONS)[number];

// Control characters (including line breaks and tabs) are removed, then the ends are trimmed.
export function cleanNote(value: string): string {
  return value.replace(/\p{Cc}/gu, "").trim();
}

export const disputeInputSchema = z.strictObject({
  reason: z.enum(DISPUTE_REASONS, { error: "Choose a reason." }),
  note: z
    .string()
    .nullish()
    .transform((value) => {
      const cleaned = cleanNote(value ?? "");
      return cleaned === "" ? null : cleaned;
    })
    .pipe(z.string().refine((s) => [...s].length <= DISPUTE_NOTE_MAX_CHARS, `Keep the note to ${DISPUTE_NOTE_MAX_CHARS} characters.`).nullable()),
});

export const emptyAcknowledgeInputSchema = z.strictObject({});

export type DisputeInput = z.infer<typeof disputeInputSchema>;
