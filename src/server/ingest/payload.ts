import { z } from "zod";
import { CONVERSION_EVENT_TYPES } from "@/server/domain/enums";

// The ingest body (PRD 10.6.3). Strict: a field the contract does not name is refused, not stored.
// An event type outside the PRD's five is refused (PRD 10.9 IR rules; "reject unknown event types").

const SITE_ID = /^bp_site_[A-Za-z0-9]{4,64}$/;
const ID = /^[A-Za-z0-9._:-]{1,100}$/;
const REF = /^[A-Za-z0-9_-]{1,128}$/;
// Printable, no control characters.
const OPAQUE = /^[^\u0000-\u001f\u007f]{1,100}$/;
const INT32_MAX = 2_147_483_647;

export const sitePeekSchema = z.object({ site: z.string().regex(SITE_ID) });

export const eventSchema = z
  .object({
    site: z.string().regex(SITE_ID),
    // The click token the page captured from ?bp_ref= (PRD 10.8.1). Missing is allowed: IR-03 stores it excluded.
    ref: z.string().regex(REF).optional(),
    type: z.enum(CONVERSION_EVENT_TYPES),
    event_id: z.string().regex(ID),
    occurred_at: z.iso.datetime().optional(),
    user_ref: z.string().regex(OPAQUE).optional(),
    test: z.boolean().optional(),
    // Server path only, checked by the service.
    email_sha256: z.string().regex(/^[0-9a-f]{64}$/).optional(),
    value_cents: z.number().int().min(0).max(INT32_MAX).optional(),
  })
  .strict();

export type IngestPayload = z.infer<typeof eventSchema>;
