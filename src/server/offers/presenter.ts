import type { OfferWithStartup } from "@/server/offers/repository";

// Response shape for an offer: snake_case, ISO 8601 UTC times, money as integer cents
// (PRD 10.6.1). Built field by field, never by spreading the row, so a column added to the
// table later is private until someone chooses to expose it.

const iso = (value: Date | null): string | null => (value ? value.toISOString() : null);

export function toPublicOffer({ offer, startup }: OfferWithStartup) {
  return {
    id: offer.id,
    slug: offer.slug,
    status: offer.status,
    title: offer.title,
    product_url: offer.productUrl,
    objective: offer.objective,
    deliverable_type: offer.deliverableType,
    platforms: offer.platforms,
    audience_problem: offer.audienceProblem,
    must_show: offer.mustShow,
    no_go: offer.noGo,
    angle_cards: offer.angleCards,
    content_formats: offer.contentFormats,
    target_regions: offer.targetRegions,
    target_languages: offer.targetLanguages,
    min_followers: offer.minFollowers,
    follower_min_is_required: offer.followerMinIsRequired,
    beginner_friendly: offer.beginnerFriendly,
    usage_rights: offer.usageRights,
    terms: offer.terms,
    measurement_days: offer.measurementDays,
    attribution_days: offer.attributionDays,
    slots_total: offer.slotsTotal,
    slots_filled: offer.slotsFilled,
    require_draft_link: offer.requireDraftLink,
    disclosure_required: offer.disclosureRequired,
    link_mode: offer.linkMode,
    listing_starts_at: iso(offer.listingStartsAt),
    listing_ends_at: iso(offer.listingEndsAt),
    created_at: iso(offer.createdAt),
    startup: {
      slug: startup.slug,
      name: startup.name,
      website_url: startup.websiteUrl,
      pitch: startup.pitch,
      founding_partner_number: startup.foundingPartnerNumber,
    },
  };
}

// What only the owning founder sees, on top of the public fields.
export function toOwnerOffer(row: OfferWithStartup) {
  const { offer } = row;
  return {
    ...toPublicOffer(row),
    commercial_source: offer.commercialSource,
    is_founding_listing: offer.isFoundingListing,
    extension_used: offer.extensionUsed,
    fit_answers: offer.fitAnswers,
    publish_authority_ack_at: iso(offer.publishAuthorityAckAt),
  };
}

export type PublicOffer = ReturnType<typeof toPublicOffer>;
