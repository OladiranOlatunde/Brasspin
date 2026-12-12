import { sql } from "drizzle-orm";
import { check, index, jsonb, pgTable, smallint, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { citext, createdAt, inList, tstz } from "@/db/columns";
import { deals } from "@/db/schema/deals";
import { startups, users } from "@/db/schema/identity";
import { offers } from "@/db/schema/offers";

import { INVITE_STATUSES } from "@/server/domain/enums";

// Invite-first deals (ADR-038, proposed). An invite is not a deal: nothing but this row exists until
// the creator accepts, and an invite that is not accepted never creates one. The terms are frozen
// here at send time, with the same canonical hash as an accepted application.
export const dealInvites = pgTable(
  "deal_invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => offers.id),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    // Personal data. Cleared when the invite leaves `pending` (the hash below stays).
    inviteeEmail: citext("invitee_email"),
    // Keyed hash of the lower-cased address: the address lock at accept, and the suppression key.
    inviteeEmailHash: text("invitee_email_hash").notNull(),
    // SHA-256 of the 256-bit token. The token itself is never stored here.
    tokenHash: text("token_hash").notNull().unique(),
    status: text("status").notNull().default("pending"),
    expiresAt: tstz("expires_at").notNull(),
    termsSnapshot: jsonb("terms_snapshot").$type<Record<string, unknown>>().notNull(),
    termsHash: text("terms_hash").notNull(),
    canonVersion: smallint("canon_version").notNull().default(1),
    promoCode: text("promo_code"),
    founderNote: text("founder_note"),
    sendCount: smallint("send_count").notNull().default(1),
    lastSentAt: tstz("last_sent_at").notNull(),
    acceptedDealId: uuid("accepted_deal_id").references(() => deals.id),
    decidedAt: tstz("decided_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("deal_invites_offer_status_idx").on(t.offerId, t.status),
    index("deal_invites_expiry_idx").on(t.status, t.expiresAt),
    // One open invite per address per offer.
    uniqueIndex("deal_invites_pending_address_unique").on(t.offerId, t.inviteeEmailHash).where(sql`${t.status} = 'pending'`),
    check("deal_invites_status_check", inList(t.status, INVITE_STATUSES)),
    check("deal_invites_note_length_check", sql`char_length(${t.founderNote}) <= 500`),
    check("deal_invites_send_count_check", sql`${t.sendCount} between 1 and 10`),
  ],
);

// "I don't know this person" (ADR-038 section 4.2): no founder can invite this address again.
export const inviteSuppressions = pgTable("invite_suppressions", {
  emailHash: text("email_hash").primaryKey(),
  createdAt: createdAt(),
});
