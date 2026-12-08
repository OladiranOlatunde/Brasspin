import { z } from "zod";
import { DELIVERABLE_TYPES, INVITE_STATUSES } from "@/server/domain/enums";
import { termsSchema } from "@/server/domain/terms";
import type { FounderInvite, FounderInviteView, FounderOfferSummary, FounderRights } from "./invite-types";

// The founder's two reads, checked before the screen uses them: GET /api/v1/offers/{slug} (the owner's view,
// toOwnerOffer in src/server/offers/presenter.ts) and GET /api/v1/offers/{id}/invites (InviteView in
// src/server/invites/service.ts). A reply that does not fit is "could not load", never a guess.

const rightsSchema = z
  .object({
    organic_repost: z.boolean().optional(),
    paid_ads_days: z.number().int().nonnegative().optional(),
    spark_code: z.boolean().optional(),
    cross_post: z.boolean().optional(),
    collab_post: z.boolean().optional(),
  })
  .nullable();

const ownerOfferSchema = z.object({
  id: z.string().min(1),
  status: z.string(),
  title: z.string().nullable(),
  deliverable_type: z.enum(DELIVERABLE_TYPES).nullable(),
  usage_rights: rightsSchema,
  terms: termsSchema,
  slots_total: z.number().int().nullable(),
  slots_filled: z.number().int(),
  startup: z.object({ name: z.string() }),
});

const inviteSchema = z.object({
  invite_id: z.string().min(1),
  status: z.enum(INVITE_STATUSES),
  invitee_email: z.string().nullable(),
  expires_at: z.string(),
  send_count: z.number().int(),
  max_sends: z.number().int(),
  created_at: z.string(),
  delivery_state: z.enum(["pending", "sent", "failed", "not_sent", "unknown"]),
  accepted_deal_id: z.string().nullable(),
  private_link_path: z.string().optional(),
});

const listSchema = z.object({ items: z.array(inviteSchema) });

// Where an invite's private link lives, from the path the create or resend reply carries. The origin is the page's own.
export function absoluteLink(path: string, origin: string): string {
  return `${origin}${path}`;
}

export function inviteFrom(body: unknown, origin: string | null): FounderInvite | null {
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    inviteId: d.invite_id,
    status: d.status,
    inviteeEmail: d.invitee_email,
    expiresAt: d.expires_at,
    sendCount: d.send_count,
    maxSends: d.max_sends,
    createdAt: d.created_at,
    delivery: d.delivery_state,
    dealId: d.accepted_deal_id,
    link: d.private_link_path !== undefined && origin !== null ? absoluteLink(d.private_link_path, origin) : null,
  };
}

export function invitesFrom(body: unknown): FounderInvite[] | null {
  const parsed = listSchema.safeParse(body);
  if (!parsed.success) return null;
  return parsed.data.items.map((item) => inviteFrom(item, null)).filter((item): item is FounderInvite => item !== null);
}

export type FounderOffer = { offerId: string; live: boolean; full: boolean; summary: FounderOfferSummary };

export function offerFrom(body: unknown): FounderOffer | null {
  const parsed = ownerOfferSchema.safeParse(body);
  if (!parsed.success) return null;
  const d = parsed.data;
  const rights = d.usage_rights ?? {};
  const mapped: FounderRights = {
    organicRepost: rights.organic_repost === true,
    paidAdsDays: rights.paid_ads_days ?? 0,
    sparkCode: rights.spark_code === true,
    crossPost: rights.cross_post === true,
    collabPost: rights.collab_post === true,
  };
  return {
    offerId: d.id,
    live: d.status === "live",
    full: d.slots_total === null || d.slots_filled >= d.slots_total,
    summary: { offerTitle: d.title, startupName: d.startup.name, terms: d.terms, deliverablesTotal: d.terms.deliverablesTotal, rights: mapped, deliverableType: d.deliverable_type },
  };
}

// The status and bodies of the two reads, as the screen. 401, 403 and 404 are all "you can't invite for this offer":
// the server answers 404 for an offer that is not the caller's, so the screen does not tell them apart.
export function founderViewFrom(
  offerReply: { status: number; body: unknown },
  invitesReply: { status: number; body: unknown } | null,
): FounderInviteView {
  if ([401, 403, 404].includes(offerReply.status)) return { state: "denied" };
  if (offerReply.status !== 200) return { state: "load_failed" };
  const offer = offerFrom(offerReply.body);
  if (offer === null) return { state: "load_failed" };
  if (!offer.live || offer.full) return { state: "not_live" };
  if (invitesReply === null || [401, 403, 404].includes(invitesReply.status)) return { state: "denied" };
  const invites = invitesReply.status === 200 ? invitesFrom(invitesReply.body) : null;
  if (invites === null) return { state: "load_failed" };
  return { state: "ready", offer: offer.summary, invites, capacity: "available" };
}

export function offerIdFrom(body: unknown): string | null {
  return offerFrom(body)?.offerId ?? null;
}
