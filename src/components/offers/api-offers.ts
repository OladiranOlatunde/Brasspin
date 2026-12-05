import { DELIVERABLE_TYPES, OBJECTIVES, type OfferListItem, type OfferView } from "./offer-types";

export type ApiOffer = {
  id: string;
  slug: string;
  status: string;
  title: string;
  objective: string | null;
  deliverable_type: string | null;
  content_formats: string[];
  target_regions: string[];
  target_languages: string[];
  usage_rights: { organic_repost: boolean; paid_ads_days: number; spark_code: boolean; cross_post: boolean; collab_post: boolean };
  audience_problem: string;
  must_show: string;
  no_go: string;
  terms: { baseCents: number; deliverablesTotal: number };
  slots_total: number;
  slots_filled: number;
  created_at: string | null;
  startup: { slug: string; name: string; website_url: string; pitch: string };
};

const oneOf = <T extends readonly string[]>(values: T, value: string): value is T[number] => values.includes(value);

export function toOfferListItem(row: ApiOffer): OfferListItem {
  const view: OfferView = {
    slug: row.slug,
    startupName: row.startup.name,
    pitch: row.startup.pitch || row.title,
    payCents: Number.isSafeInteger(row.terms?.baseCents) ? row.terms.baseCents : null,
    slotsTotal: row.slots_total,
    slotsLeft: Math.max(0, row.slots_total - row.slots_filled),
    objective: row.objective && oneOf(OBJECTIVES, row.objective) ? row.objective : null,
    deliverableType: row.deliverable_type && oneOf(DELIVERABLE_TYPES, row.deliverable_type) ? row.deliverable_type : null,
    deliverables: row.content_formats.length > 0 && row.terms?.deliverablesTotal > 0
      ? [{ format: row.content_formats.join(" · "), quantity: row.terms.deliverablesTotal }]
      : [],
    usageRights: row.usage_rights.paid_ads_days > 0 || row.usage_rights.spark_code ? "ads" : row.usage_rights.organic_repost || row.usage_rights.cross_post || row.usage_rights.collab_post ? "repost" : "none",
    audienceProblem: row.audience_problem,
    mustShow: row.must_show,
    mustAvoid: row.no_go,
    status: row.status === "filled" || row.slots_filled >= row.slots_total ? "full" : row.status === "live" ? "live" : "ended",
  };
  return { offer: view, publishedAt: row.created_at?.slice(0, 10) ?? "" };
}
