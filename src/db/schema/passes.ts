import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, smallint, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { cents, createdAt, inList, tstz } from "@/db/columns";
import { startups } from "@/db/schema/identity";
import { offers } from "@/db/schema/offers";
import { PASS_KINDS, PASS_STATUSES } from "@/server/domain/enums";

// Campaign Pass and Founding Annual Pass (ADR-035, founder-approved 5 Dec 2026). A pass is bought
// by a startup through the payment provider; the entitlement it gives is checked when a deal is
// created, never retroactively. Money is integer cents.
export const passes = pgTable(
  "passes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id),
    kind: text("kind").notNull(),
    status: text("status").notNull(),
    // The price paid, frozen at purchase, so a later price change never alters a bought pass.
    amountCents: cents("amount_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    // Campaign only: the deal limit at purchase (a snapshot of CAMPAIGN_PASS_MAX_DEALS).
    dealLimit: smallint("deal_limit"),
    // Campaign only: set when the offer is published under the pass.
    offerId: uuid("offer_id")
      .unique()
      .references(() => offers.id),
    // Founding Annual only.
    foundingSeatNumber: integer("founding_seat_number").unique(),
    startsAt: tstz("starts_at"),
    endsAt: tstz("ends_at"),
    // The seat hold of a pending Founding Annual checkout.
    reservedUntil: tstz("reserved_until"),
    polarCheckoutId: text("polar_checkout_id").unique(),
    polarOrderId: text("polar_order_id").unique(),
    paidAt: tstz("paid_at"),
    refundedAt: tstz("refunded_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("passes_startup_idx").on(t.startupId, t.status),
    index("passes_pending_idx").on(t.status, t.createdAt),
    // One open Founding Annual Pass per startup.
    uniqueIndex("passes_one_open_annual_unique")
      .on(t.startupId)
      .where(sql`${t.kind} = 'founding_annual' and ${t.status} in ('pending_payment', 'active')`),
    check("passes_kind_check", inList(t.kind, PASS_KINDS)),
    check("passes_status_check", inList(t.status, PASS_STATUSES)),
    check("passes_amount_check", sql`${t.amountCents} >= 0`),
    check("passes_currency_check", sql`${t.currency} = 'USD'`),
    check(
      "passes_kind_columns_check",
      sql`(${t.kind} = 'campaign' and ${t.dealLimit} is not null and ${t.foundingSeatNumber} is null and ${t.endsAt} is null)
        or (${t.kind} = 'founding_annual' and ${t.dealLimit} is not null and ${t.offerId} is null)`,
    ),
  ],
);
