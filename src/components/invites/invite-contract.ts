import { z } from "zod";
import { termsSchema } from "@/server/domain/terms";
import type { AcceptView, InvitePreview, Session } from "./invite-types";

// GET /api/v1/invites/{token} (TokenView and AcceptedInviteView in src/server/invites/service.ts), checked before the
// screen uses it. A reply that does not fit is "could not load", never a guess at what the invite says.
const rightsSchema = z
  .object({
    organic_repost: z.boolean().optional(),
    paid_ads_days: z.number().int().nonnegative().optional(),
    spark_code: z.boolean().optional(),
    cross_post: z.boolean().optional(),
    collab_post: z.boolean().optional(),
  })
  .nullable();

const openSchema = z.object({
  state: z.literal("open"),
  startup_name: z.string(),
  founder_name: z.string().nullable(),
  deliverables: z.array(z.object({ seq: z.number().int(), title: z.string(), due_in_days: z.number().int().nonnegative() })).min(1),
  usage_rights: rightsSchema,
  payment_schedule: z.enum(["on_completion", "batch"]),
  offer_title: z.string().nullable(),
  founder_note: z.string().nullable(),
  terms: termsSchema,
  expires_at: z.string(),
  invited_address: z.string().nullable(),
  open: z.boolean(),
});

const acceptedSchema = z.object({ state: z.literal("accepted"), accepted_deal_id: z.string().min(1) });

export const dealHref = (dealId: string): string => `/creator/deals/${encodeURIComponent(dealId)}`;

// The creator's session against the invited address. The server only ever gives the masked address, so the two masked
// forms are compared; a mismatch here is a hint for the screen, and the server's own check still decides on Accept.
export function sessionFor(input: { signedIn: boolean; maskedSessionEmail: string | null; invitedAddress: string | null }): Session {
  if (!input.signedIn) return "signed_out";
  if (input.invitedAddress !== null && input.maskedSessionEmail !== null && input.maskedSessionEmail !== input.invitedAddress) return "wrong_account";
  return "signed_in";
}

export function previewFrom(body: unknown): InvitePreview | null {
  const parsed = openSchema.safeParse(body);
  if (!parsed.success) return null;
  const d = parsed.data;
  const rights = d.usage_rights ?? {};
  return {
    founderName: d.founder_name,
    startupName: d.startup_name,
    offerTitle: d.offer_title,
    founderNote: d.founder_note,
    terms: d.terms,
    deliverables: d.deliverables.map((row) => ({ seq: row.seq, title: row.title, dueInDays: row.due_in_days })),
    rights: {
      organicRepost: rights.organic_repost === true,
      paidAdsDays: rights.paid_ads_days ?? 0,
      sparkCode: rights.spark_code === true,
      crossPost: rights.cross_post === true,
      collabPost: rights.collab_post === true,
    },
    payment: d.payment_schedule,
    expiresAt: d.expires_at,
    invitedAddress: d.invited_address,
  };
}

// The status and body of the view call, as the screen. Every not-open answer (unknown, expired, revoked, used,
// declined, malformed) is the server's one 404, and shows the one closed screen.
export function acceptViewFrom(status: number, body: unknown, session: { signedIn: boolean; maskedSessionEmail: string | null }): AcceptView {
  if (status === 404) return { state: "closed" };
  if (status !== 200) return { state: "load_failed" };
  const accepted = acceptedSchema.safeParse(body);
  if (accepted.success) return { state: "already_accepted", dealHref: dealHref(accepted.data.accepted_deal_id) };
  const preview = previewFrom(body);
  if (preview === null) return { state: "load_failed" };
  if (!(body as { open: boolean }).open) return { state: "unavailable", preview };
  return { state: "valid", preview, session: sessionFor({ ...session, invitedAddress: preview.invitedAddress }) };
}
