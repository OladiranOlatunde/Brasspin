import type { applications, creators, socialAccounts } from "@/db/schema";
import type { AuditEntry, OfferRow, StartupRow } from "@/server/offers/repository";

export type ApplicationRow = typeof applications.$inferSelect;
export type NewApplicationRow = typeof applications.$inferInsert;
export type CreatorRow = typeof creators.$inferSelect;
export type NewCreatorRow = typeof creators.$inferInsert;
export type NewSocialAccountRow = typeof socialAccounts.$inferInsert;
export type SocialAccountRef = { id: string; creatorId: string };

export type OfferWithOwner = { offer: OfferRow; startup: StartupRow };

// One application with everything the accept and decline decisions need, read in one query.
export type ApplicationContext = {
  application: ApplicationRow;
  offer: OfferRow;
  startup: StartupRow;
  // The user behind the creator who applied.
  applicantUserId: string;
  // The deal made from this application, once it has been accepted.
  deal: { id: string; termsHash: string } | null;
};

export type CreateApplication = {
  application: NewApplicationRow;
  // Set on a creator's first application: the profile and the 18+ attestation are written with it.
  newCreator: { row: NewCreatorRow; adultAttestedAt: Date } | null;
  // The channel/handle the creator applied with (US-04). Either one they already have, or a new
  // self-reported row written with the application so the FK is satisfied.
  socialAccount: { existingId: string } | { row: NewSocialAccountRow };
  // Profile fields the application carries. A new profile gets them in its row. An existing profile
  // is updated with the ones that were given (a non-empty list, a non-null band) and keeps the rest.
  profile: { formats: string[]; audienceCountries: string[]; activeDealsBand: string | null };
  audit: AuditEntry[];
};

// Everything accepting an application changes, in the PRD's words (US-05): the slot count, the
// application, a new deal with frozen terms. Status values come from the state machines, so no
// state name is written in SQL.
export type AcceptChange = {
  applicationId: string;
  applicationFrom: string;
  applicationTo: string;
  offerId: string;
  offerFrom: string;
  // What the offer becomes when this acceptance fills its last slot.
  offerFilledTo: string;
  dealId: string;
  dealStatus: string;
  startupId: string;
  creatorId: string;
  termsSnapshot: unknown;
  termsHash: string;
  canonVersion: number;
  measurementDays: number;
  attributionDays: number;
  promoCode: string | null;
  linkMode: string;
  acceptedAt: Date;
  confirmBy: Date;
  actorUserId: string;
  requestId: string;
};

export type DeclineChange = {
  applicationId: string;
  from: string;
  to: string;
  decidedAt: Date;
  audit: AuditEntry;
};

export interface ApplicationRepository {
  findOfferWithStartup(offerId: string): Promise<OfferWithOwner | null>;
  findCreatorByUser(userId: string): Promise<CreatorRow | null>;
  // Whether the user has already attested they are 18 or older. Null when the user is unknown.
  findAdultAttestedAt(userId: string): Promise<Date | null>;
  findApplicationByOfferAndCreator(offerId: string, creatorId: string): Promise<ApplicationRow | null>;
  // The creator who holds a handle on a platform, or null. (platform, handle) is unique.
  findSocialAccount(platform: string, handle: string): Promise<SocialAccountRef | null>;
  // Inserts the application, the audit rows and, on a first application, the creator profile and
  // the attestation, in one transaction. Throws UniqueViolation on a duplicate handle, a second
  // profile for the same user, or a second application by the same creator to the same offer.
  createApplication(input: CreateApplication): Promise<ApplicationRow>;
  findApplicationContext(applicationId: string): Promise<ApplicationContext | null>;
  // A deal of this startup that already uses the promo code (case-insensitive), not cancelled.
  findDealByPromo(startupId: string, promoCode: string): Promise<{ dealId: string } | null>;
  // One atomic change: slots_filled + 1 (and the offer to filled when it was the last slot), the
  // application to accepted, a deal in awaiting_confirmation, and their audit rows. Returns the
  // deal id, or null when nothing changed because the offer is no longer live with a free slot or
  // the application is no longer submitted. Throws UniqueViolation on a promo code already used.
  acceptApplication(change: AcceptChange): Promise<{ dealId: string } | null>;
  // submitted -> declined and its audit row in one statement. False when it was no longer submitted.
  declineApplication(change: DeclineChange): Promise<boolean>;
}
