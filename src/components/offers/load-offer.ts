import "server-only";
import { z } from "zod";
import { withOfferHandlers } from "@/server/offers/runtime";
import { toOfferListItem, type ApiOffer } from "./api-offers";
import type { OfferView } from "./offer-types";

// One offer, read on the server through Backend's own handler (GET /api/v1/offers/{slug}), so the page's HTML and its
// robots tag come from the same record. An ended offer must not be indexed (PRD US-03), and a client-side fetch cannot
// say so in the first response.
const rowSchema = z.object({
  slug: z.string().min(1),
  status: z.string(),
  slots_total: z.number().int().nonnegative(),
  slots_filled: z.number().int().nonnegative(),
  content_formats: z.array(z.string()),
  usage_rights: z.object({ paid_ads_days: z.number(), spark_code: z.boolean(), organic_repost: z.boolean(), cross_post: z.boolean(), collab_post: z.boolean() }),
  startup: z.object({ name: z.string(), pitch: z.string().nullable().optional() }),
}).passthrough();

export type OfferRead = { state: "ready"; offer: OfferView } | { state: "missing" } | { state: "error" };

export async function loadOffer(slug: string): Promise<OfferRead> {
  try {
    const request = new Request(`http://internal.invalid/api/v1/offers/${encodeURIComponent(slug)}`);
    const response = await withOfferHandlers((handlers) => handlers.read(request, slug));
    if (response.status === 404) return { state: "missing" };
    if (!response.ok) return { state: "error" };
    const body: unknown = await response.json();
    if (!rowSchema.safeParse(body).success) return { state: "error" };
    return { state: "ready", offer: toOfferListItem(body as ApiOffer).offer };
  } catch {
    return { state: "error" };
  }
}
