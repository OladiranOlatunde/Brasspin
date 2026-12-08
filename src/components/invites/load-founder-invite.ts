import "server-only";
import { getSession } from "@/auth";
import { withInviteHandlers } from "@/server/invites/runtime";
import { withOfferHandlers } from "@/server/offers/runtime";
import { founderViewFrom, offerFrom, offerIdFrom } from "./founder-invite-contract";
import type { FounderInviteView } from "./invite-types";

export type FounderInviteLoad = { kind: "signin" } | { kind: "page"; view: FounderInviteView; offerId: string | null };

async function answer(response: Response): Promise<{ status: number; body: unknown }> {
  return { status: response.status, body: await response.json().catch(() => null) };
}

// What the founder's invite page shows, read through Backend's own handlers (so the answers are the API's, with its
// ownership checks): the owner's view of the offer, then the offer's invites. No session means "sign in", not a
// screen. Nothing here reads, keeps or returns a private link: the list never has one.
export async function loadFounderInvite(slug: string): Promise<FounderInviteLoad> {
  try {
    if (!(await getSession())?.user?.id) return { kind: "signin" };
    const offerReply = await answer(await withOfferHandlers((handlers) => handlers.read(new Request(`http://internal.invalid/api/v1/offers/${encodeURIComponent(slug)}`), slug)));
    const offerId = offerReply.status === 200 ? offerIdFrom(offerReply.body) : null;
    let invitesReply: { status: number; body: unknown } | null = null;
    const offer = offerReply.status === 200 ? offerFrom(offerReply.body) : null;
    if (offerId !== null && offer?.live && !offer.full) {
      invitesReply = await answer(await withInviteHandlers((handlers) => handlers.list(new Request(`http://internal.invalid/api/v1/offers/${offerId}/invites`), offerId)));
    }
    return { kind: "page", view: founderViewFrom(offerReply, invitesReply), offerId };
  } catch {
    return { kind: "page", view: { state: "load_failed" }, offerId: null };
  }
}
