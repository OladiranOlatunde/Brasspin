import { and, eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { applications, auditLog, creators, deals, offers, socialAccounts, startups, users } from "@/db/schema";
import { auditRow, uniqueViolationOf } from "@/server/offers/repository.drizzle";
import type {
  AcceptChange,
  ApplicationContext,
  ApplicationRepository,
  ApplicationRow,
  CreateApplication,
  CreatorRow,
  DeclineChange,
  OfferWithOwner,
  SocialAccountRef,
} from "@/server/applications/repository";

// The only module that writes SQL for applications. The driver is node-postgres (ADR-041):
// `db.transaction` and a single statement are how a change and its audit rows stay together
// (PRD 10.5).

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

// The handle the transaction callback receives.
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export function createDrizzleApplicationRepository(db: Database): ApplicationRepository {
  return {
    async findOfferWithStartup(offerId: string): Promise<OfferWithOwner | null> {
      const rows = await db
        .select({ offer: offers, startup: startups })
        .from(offers)
        .innerJoin(startups, eq(offers.startupId, startups.id))
        .where(eq(offers.id, offerId))
        .limit(1);
      return rows[0] ?? null;
    },

    async findCreatorByUser(userId: string): Promise<CreatorRow | null> {
      const rows = await db.select().from(creators).where(eq(creators.userId, userId)).limit(1);
      return rows[0] ?? null;
    },

    async findAdultAttestedAt(userId: string): Promise<Date | null> {
      const rows = await db
        .select({ adultAttestedAt: users.adultAttestedAt })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      return rows[0]?.adultAttestedAt ?? null;
    },

    async findApplicationByOfferAndCreator(offerId: string, creatorId: string): Promise<ApplicationRow | null> {
      const rows = await db
        .select()
        .from(applications)
        .where(and(eq(applications.offerId, offerId), eq(applications.creatorId, creatorId)))
        .limit(1);
      return rows[0] ?? null;
    },

    async findSocialAccount(platform: string, handle: string): Promise<SocialAccountRef | null> {
      const rows = await db
        .select({ id: socialAccounts.id, creatorId: socialAccounts.creatorId })
        .from(socialAccounts)
        .where(and(eq(socialAccounts.platform, platform), eq(socialAccounts.handle, handle)))
        .limit(1);
      return rows[0] ?? null;
    },

    // One transaction (db.transaction): the profile (new or updated), the handle, the application and
    // the audit rows are written together or not at all. Statement order is the FK order.
    async createApplication(input: CreateApplication): Promise<ApplicationRow> {
      const audit = input.audit.map(auditRow);
      const { profile, newCreator } = input;
      const steps: ((tx: Tx) => PromiseLike<unknown>)[] = [];

      if (newCreator) {
        const { row, adultAttestedAt } = newCreator;
        steps.push(
          (tx) =>
            tx.insert(creators).values({
              ...row,
              formats: profile.formats,
              audienceCountries: profile.audienceCountries,
              activeDealsBand: profile.activeDealsBand,
            }),
          (tx) => tx.update(users).set({ adultAttestedAt }).where(eq(users.id, row.userId)),
        );
      } else {
        const changes: Partial<typeof creators.$inferInsert> = {};
        if (profile.formats.length > 0) changes.formats = profile.formats;
        if (profile.audienceCountries.length > 0) changes.audienceCountries = profile.audienceCountries;
        if (profile.activeDealsBand !== null) changes.activeDealsBand = profile.activeDealsBand;
        if (Object.keys(changes).length > 0) {
          steps.push((tx) => tx.update(creators).set(changes).where(eq(creators.id, input.application.creatorId)));
        }
      }

      if ("row" in input.socialAccount) {
        const socialRow = input.socialAccount.row;
        steps.push((tx) => tx.insert(socialAccounts).values(socialRow));
      }

      try {
        const created = await db.transaction(async (tx) => {
          for (const step of steps) await step(tx);
          const [inserted] = await tx.insert(applications).values(input.application).returning();
          await tx.insert(auditLog).values(audit);
          return inserted;
        });
        if (!created) throw new Error("insert returned no row");
        return created;
      } catch (error) {
        throw uniqueViolationOf(error) ?? error;
      }
    },

    async findApplicationContext(applicationId: string): Promise<ApplicationContext | null> {
      const rows = await db
        .select({
          application: applications,
          offer: offers,
          startup: startups,
          applicantUserId: creators.userId,
          dealId: deals.id,
          dealTermsHash: deals.termsHash,
        })
        .from(applications)
        .innerJoin(offers, eq(applications.offerId, offers.id))
        .innerJoin(startups, eq(offers.startupId, startups.id))
        .innerJoin(creators, eq(applications.creatorId, creators.id))
        .leftJoin(deals, eq(deals.applicationId, applications.id))
        .where(eq(applications.id, applicationId))
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      return {
        application: row.application,
        offer: row.offer,
        startup: row.startup,
        applicantUserId: row.applicantUserId,
        deal: row.dealId !== null && row.dealTermsHash !== null ? { id: row.dealId, termsHash: row.dealTermsHash } : null,
      };
    },

    async findDealByPromo(startupId: string, promoCode: string): Promise<{ dealId: string } | null> {
      // Mirrors the partial unique index deals_promo_unique: same startup, case-insensitive,
      // and a cancelled deal frees its code.
      const result = await db.execute(sql`
        select id from deals
        where startup_id = ${startupId}::uuid
          and lower(promo_code) = lower(${promoCode})
          and status <> 'cancelled'
        limit 1
      `);
      const found = rowsOf(result)[0];
      return found ? { dealId: String(found.id) } : null;
    },

    // One statement, so it is atomic: either every change below happens or none does. Each
    // later step reads the rows an earlier one actually changed, so a lost race (the offer filled
    // or the application was decided by someone else first) changes nothing and a half-done
    // accept cannot exist. The offer UPDATE takes the row lock, so two founders' simultaneous
    // accepts for the last slot are serialised and only one passes `slots_filled < slots_total`.
    // A data-modifying WITH always runs to completion even when the final SELECT does not read it.
    async acceptApplication(change: AcceptChange): Promise<{ dealId: string } | null> {
      const at = change.acceptedAt.toISOString();
      try {
        const result = await db.execute(sql`
          with slot as (
            update offers
            set slots_filled = slots_filled + 1,
                status = case when slots_filled + 1 >= slots_total then ${change.offerFilledTo} else status end
            where id = ${change.offerId}::uuid
              and status = ${change.offerFrom}
              and slots_filled < slots_total
            returning id, status as new_status, slots_filled as new_filled
          ),
          app as (
            update applications
            set status = ${change.applicationTo}, decided_at = ${at}::timestamptz
            where id = ${change.applicationId}::uuid
              and status = ${change.applicationFrom}
              and exists (select 1 from slot)
            returning id
          ),
          deal as (
            insert into deals (
              id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, canon_version,
              measurement_days, attribution_days, accepted_at, promo_code, link_mode, confirm_by
            )
            select ${change.dealId}::uuid, ${change.offerId}::uuid, app.id, ${change.startupId}::uuid,
                   ${change.creatorId}::uuid, ${change.dealStatus}, ${JSON.stringify(change.termsSnapshot)}::jsonb,
                   ${change.termsHash}, ${change.canonVersion}::smallint, ${change.measurementDays}::smallint, ${change.attributionDays}::smallint,
                   ${at}::timestamptz, ${change.promoCode}, ${change.linkMode}, ${change.confirmBy.toISOString()}::timestamptz
            from app
            returning id
          ),
          log_application as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${change.actorUserId}::uuid, 'user', 'application.transition', 'application', app.id,
                   jsonb_build_object('status', ${change.applicationFrom}::text),
                   jsonb_build_object('status', ${change.applicationTo}::text, 'deal_id', ${change.dealId}::text),
                   ${change.requestId}
            from app
          ),
          log_deal as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${change.actorUserId}::uuid, 'user', 'deal.create', 'deal', deal.id, null,
                   jsonb_build_object(
                     'status', ${change.dealStatus}::text,
                     'terms_hash', ${change.termsHash}::text,
                     'canon_version', ${change.canonVersion}::int,
                     'application_id', ${change.applicationId}::text,
                     'offer_id', ${change.offerId}::text
                   ),
                   ${change.requestId}
            from deal
          ),
          log_offer as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${change.actorUserId}::uuid, 'user', 'offer.transition', 'offer', slot.id,
                   jsonb_build_object('status', ${change.offerFrom}::text),
                   jsonb_build_object('status', slot.new_status, 'slots_filled', slot.new_filled),
                   ${change.requestId}
            from slot
            where slot.new_status = ${change.offerFilledTo}
          )
          select id from deal
        `);
        const created = rowsOf(result)[0];
        return created ? { dealId: String(created.id) } : null;
      } catch (error) {
        throw uniqueViolationOf(error) ?? error;
      }
    },

    // One statement, so the UPDATE and its audit row cannot be separated, and the audit row
    // is built from the row the UPDATE actually changed.
    async declineApplication(change: DeclineChange): Promise<boolean> {
      const { audit } = change;
      const result = await db.execute(sql`
        with updated as (
          update applications
          set status = ${change.to}, decided_at = ${change.decidedAt.toISOString()}::timestamptz
          where id = ${change.applicationId}::uuid and status = ${change.from}
          returning id
        ),
        logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${audit.actorUserId}::uuid, 'user', ${audit.action}, ${audit.entityType}, updated.id,
                 ${JSON.stringify(audit.before)}::jsonb, ${JSON.stringify(audit.after)}::jsonb, ${audit.requestId}
          from updated
        )
        select id from updated
      `);
      return rowsOf(result).length > 0;
    },
  };
}
