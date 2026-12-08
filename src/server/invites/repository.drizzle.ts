import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { creators, dealInvites, deals, offers, startups, users } from "@/db/schema";
import { uniqueViolationOf } from "@/server/offers/repository.drizzle";
import { dealCapHasRoom } from "@/server/passes/repository.drizzle";
import type {
  AcceptInvite,
  InviteOffer,
  InviteRepository,
  InviteRow,
  NewCreator,
  NewInvite,
  ResendInvite,
  TokenInvite,
} from "@/server/invites/repository";

// The only module that writes SQL for invites. Each change is one statement, so it is atomic on
// its own; the few that touch several tables use `db.transaction` (node-postgres pool, ADR-041).

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

const iso = (value: Date) => value.toISOString();

const inviteColumns = {
  id: dealInvites.id,
  offerId: dealInvites.offerId,
  inviteeEmail: dealInvites.inviteeEmail,
  status: dealInvites.status,
  expiresAt: dealInvites.expiresAt,
  termsHash: dealInvites.termsHash,
  promoCode: dealInvites.promoCode,
  founderNote: dealInvites.founderNote,
  sendCount: dealInvites.sendCount,
  lastSentAt: dealInvites.lastSentAt,
  acceptedDealId: dealInvites.acceptedDealId,
  createdAt: dealInvites.createdAt,
  deliveryStatus: sql<string | null>`(select o.status from notifications_outbox o where o.idempotency_key = 'invite:' || "deal_invites"."id"::text || ':send:' || "deal_invites"."send_count"::text)`,
};

export function createDrizzleInviteRepository(db: Database): InviteRepository {
  return {
    async findOffer(offerId: string): Promise<InviteOffer | null> {
      const rows = await db
        .select({
          offerId: offers.id,
          startupId: offers.startupId,
          startupName: startups.name,
          ownerUserId: startups.ownerUserId,
          title: offers.title,
          status: offers.status,
          slotsTotal: offers.slotsTotal,
          slotsFilled: offers.slotsFilled,
          terms: offers.terms,
          deliverableType: offers.deliverableType,
          commercialSource: offers.commercialSource,
          measurementDays: offers.measurementDays,
          attributionDays: offers.attributionDays,
          linkMode: offers.linkMode,
          usesPromoCodes: offers.usesPromoCodes,
        })
        .from(offers)
        .innerJoin(startups, eq(offers.startupId, startups.id))
        .where(eq(offers.id, offerId))
        .limit(1);
      return rows[0] ?? null;
    },

    async listInvites(offerId: string): Promise<InviteRow[]> {
      return db.select(inviteColumns).from(dealInvites).where(eq(dealInvites.offerId, offerId)).orderBy(dealInvites.createdAt);
    },

    async findInvite(offerId: string, inviteId: string): Promise<InviteRow | null> {
      const rows = await db
        .select(inviteColumns)
        .from(dealInvites)
        .where(sql`${dealInvites.id} = ${inviteId} and ${dealInvites.offerId} = ${offerId}`)
        .limit(1);
      return rows[0] ?? null;
    },

    async findByTokenHash(tokenHash: string): Promise<TokenInvite | null> {
      const rows = await db
        .select({
          ...inviteColumns,
          inviteeEmailHash: dealInvites.inviteeEmailHash,
          startupId: dealInvites.startupId,
          startupName: startups.name,
          offerTitle: offers.title,
          offerStatus: offers.status,
          slotsTotal: offers.slotsTotal,
          slotsFilled: offers.slotsFilled,
          termsSnapshot: dealInvites.termsSnapshot,
          canonVersion: dealInvites.canonVersion,
          acceptedByUserId: creators.userId,
          founderName: users.name,
          usageRights: offers.usageRights,
          paymentSchedule: offers.payoutSchedule,
        })
        .from(dealInvites)
        .innerJoin(offers, eq(dealInvites.offerId, offers.id))
        .innerJoin(startups, eq(dealInvites.startupId, startups.id))
        .leftJoin(users, eq(startups.ownerUserId, users.id))
        .leftJoin(deals, eq(dealInvites.acceptedDealId, deals.id))
        .leftJoin(creators, eq(deals.creatorId, creators.id))
        .where(eq(dealInvites.tokenHash, tokenHash))
        .limit(1);
      return rows[0] ?? null;
    },

    async isSuppressed(emailHash: string): Promise<boolean> {
      const result = await db.execute(sql`select 1 as hit from invite_suppressions where email_hash = ${emailHash} limit 1`);
      return rowsOf(result).length > 0;
    },

    async findDealByPromo(startupId: string, promoCode: string): Promise<{ dealId: string } | null> {
      const result = await db.execute(sql`
        select id from deals where startup_id = ${startupId}::uuid and lower(promo_code) = lower(${promoCode}) and status <> 'cancelled' limit 1
      `);
      const row = rowsOf(result)[0];
      return row ? { dealId: String(row.id) } : null;
    },

    async createInvite(invite: NewInvite): Promise<"created" | "cap_reached" | "duplicate" | "deals_used"> {
      const run = async (conn: Pick<Database, "execute">): Promise<"created" | "cap_reached" | "duplicate"> => {
      try {
        const result = await conn.execute(sql`
          with made as (
            insert into deal_invites (
              id, offer_id, startup_id, created_by_user_id, invitee_email, invitee_email_hash, token_hash, status, expires_at,
              terms_snapshot, terms_hash, canon_version, promo_code, founder_note, send_count, last_sent_at, created_at
            )
            select ${invite.id}::uuid, ${invite.offerId}::uuid, ${invite.startupId}::uuid, ${invite.createdByUserId}::uuid,
                   ${invite.email}, ${invite.emailHash}, ${invite.tokenHash}, 'pending', ${iso(invite.expiresAt)}::timestamptz,
                   ${JSON.stringify(invite.termsSnapshot)}::jsonb, ${invite.termsHash}, ${invite.canonVersion}::smallint,
                   ${invite.promoCode}, ${invite.founderNote}, 1, ${iso(invite.now)}::timestamptz, ${iso(invite.now)}::timestamptz
            where (select count(*) from deal_invites where offer_id = ${invite.offerId}::uuid and status = 'pending') < ${invite.maxPending}::int
            returning id
          ),
          queued as (
            insert into notifications_outbox (idempotency_key, to_email, template, payload, send_after, status)
            select ${invite.outbox.idempotencyKey}, ${invite.outbox.toEmail}, ${invite.outbox.template},
                   ${JSON.stringify(invite.outbox.payload)}::jsonb, ${iso(invite.now)}::timestamptz, 'queued'
            from made
          ),
          logged as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${invite.audit.actorUserId}::uuid, ${invite.audit.actorKind}, ${invite.audit.action}, 'deal_invite', made.id, null,
                   jsonb_build_object('offer_id', ${invite.offerId}::text, 'status', 'pending', 'expires_at', ${iso(invite.expiresAt)}::text,
                                      'terms_hash', ${invite.termsHash}::text, 'canon_version', ${invite.canonVersion}::int),
                   ${invite.audit.requestId}
            from made
          )
          select id from made
        `);
        if (rowsOf(result).length === 0) return "cap_reached";
      } catch (error) {
        const violation = uniqueViolationOf(error);
        if (violation?.constraint.includes("pending_address")) return "duplicate";
        throw violation ?? error;
      }

      // The cap check above read a snapshot, so two simultaneous invites can both pass it. Settle
      // it by position: the newest invites past the cap are withdrawn, with their email unsent.
      const ranked = await conn.execute(sql`
        select count(*)::int as place from deal_invites
        where offer_id = ${invite.offerId}::uuid and status = 'pending'
          and (created_at, id) <= (select created_at, id from deal_invites where id = ${invite.id}::uuid)
      `);
      if (Number(rowsOf(ranked)[0]?.place ?? 0) <= invite.maxPending) return "created";
      await conn.execute(sql`
        with withdrawn as (
          update deal_invites set status = 'revoked', decided_at = ${iso(invite.now)}::timestamptz, invitee_email = null
          where id = ${invite.id}::uuid and status = 'pending' returning id
        ),
        unsent as (
          update notifications_outbox set status = 'suppressed' where idempotency_key = ${invite.outbox.idempotencyKey} and status = 'queued'
        )
        insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
        select null, 'system', 'invite.revoke', 'deal_invite', withdrawn.id, jsonb_build_object('status', 'pending'),
               jsonb_build_object('status', 'revoked', 'reason', 'pending_cap_race'), ${invite.audit.requestId}
        from withdrawn
      `);
      return "cap_reached";
      };
      // With an annual pass the deal limit is checked inside the transaction that inserts, under a per-startup
      // lock, so simultaneous invites at the limit cannot all pass (ADR-039). Without a cap it is the plain statement.
      const cap = invite.dealCap;
      if (cap === null) return run(db);
      return db.transaction(async (tx) => ((await dealCapHasRoom(tx, cap)) ? run(tx) : ("deals_used" as const)));
    },

    async resendInvite(change: ResendInvite): Promise<InviteRow | null> {
      const result = await db.execute(sql`
        with moved as (
          update deal_invites set
            token_hash = ${change.tokenHash},
            expires_at = ${iso(change.expiresAt)}::timestamptz,
            send_count = send_count + 1,
            last_sent_at = ${iso(change.now)}::timestamptz
          where id = ${change.inviteId}::uuid and offer_id = ${change.offerId}::uuid and status = 'pending'
            and send_count < ${change.maxSends}::int and last_sent_at <= ${iso(change.cooldownBefore)}::timestamptz
            and invitee_email is not null
          returning id, send_count, invitee_email
        ),
        queued as (
          insert into notifications_outbox (idempotency_key, to_email, template, payload, send_after, status)
          select 'invite:' || moved.id::text || ':send:' || moved.send_count::text, moved.invitee_email, ${change.outbox.template},
                 ${JSON.stringify(change.outbox.payload)}::jsonb, ${iso(change.now)}::timestamptz, 'queued'
          from moved
        ),
        logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${change.audit.actorUserId}::uuid, ${change.audit.actorKind}, ${change.audit.action}, 'deal_invite', moved.id, null,
                 jsonb_build_object('send_count', moved.send_count, 'expires_at', ${iso(change.expiresAt)}::text), ${change.audit.requestId}
          from moved
        )
        select id from moved
      `);
      if (rowsOf(result).length === 0) return null;
      return this.findInvite(change.offerId, change.inviteId);
    },

    async revokeInvite(input): Promise<boolean> {
      const result = await db.execute(sql`
        with moved as (
          update deal_invites set status = 'revoked', decided_at = ${iso(input.now)}::timestamptz, invitee_email = null
          where id = ${input.inviteId}::uuid and offer_id = ${input.offerId}::uuid and status = 'pending'
          returning id
        ),
        blanked as (
          update notifications_outbox set payload = '{}'::jsonb
          from moved where notifications_outbox.idempotency_key like 'invite:' || moved.id::text || ':send:%'
        ),
        logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select ${input.audit.actorUserId}::uuid, ${input.audit.actorKind}, ${input.audit.action}, 'deal_invite', moved.id,
                 jsonb_build_object('status', 'pending'), jsonb_build_object('status', 'revoked'), ${input.audit.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },

    async declineByToken(input): Promise<boolean> {
      const result = await db.execute(sql`
        with moved as (
          update deal_invites set status = 'declined', decided_at = ${iso(input.now)}::timestamptz, invitee_email = null
          where token_hash = ${input.tokenHash} and status = 'pending' and expires_at > ${iso(input.now)}::timestamptz
          returning id
        ),
        logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'invite.decline', 'deal_invite', moved.id,
                 jsonb_build_object('status', 'pending'), jsonb_build_object('status', 'declined'), ${input.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },

    async stopByToken(input): Promise<boolean> {
      const result = await db.execute(sql`
        with moved as (
          update deal_invites set status = 'declined', decided_at = ${iso(input.now)}::timestamptz, invitee_email = null
          where token_hash = ${input.tokenHash} and status = 'pending' and expires_at > ${iso(input.now)}::timestamptz
          returning id, invitee_email_hash
        ),
        suppressed as (
          insert into invite_suppressions (email_hash) select invitee_email_hash from moved on conflict (email_hash) do nothing
        ),
        logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'invite.stop', 'deal_invite', moved.id,
                 jsonb_build_object('status', 'pending'), jsonb_build_object('status', 'declined', 'suppressed', true), ${input.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },

    // `valid` locks the invite row, so a second accept of the same token waits, then finds it no longer
    // pending and takes no slot. The slot UPDATE runs only for a valid invite; the invite UPDATE only
    // when the slot was taken; the deal only for the accepted invite.
    async acceptInvite(change: AcceptInvite): Promise<{ dealId: string } | null> {
      try {
        const result = await db.execute(sql`
          with valid as (
            select id, offer_id, startup_id, terms_snapshot, terms_hash, canon_version, promo_code, founder_note
            from deal_invites
            where token_hash = ${change.tokenHash} and status = 'pending' and expires_at > ${iso(change.now)}::timestamptz
              and invitee_email_hash = ${change.emailHash}
            for update
          ),
          slot as (
            update offers
            set slots_filled = slots_filled + 1,
                status = case when slots_filled + 1 >= slots_total then ${change.offerFilledTo} else status end
            where id = (select offer_id from valid) and status = ${change.offerFrom} and slots_filled < slots_total
            returning id, status as new_status, slots_filled as new_filled
          ),
          invite as (
            update deal_invites
            set status = 'accepted', decided_at = ${iso(change.now)}::timestamptz, invitee_email = null, accepted_deal_id = ${change.dealId}::uuid
            where id = (select id from valid) and exists (select 1 from slot)
            returning id
          ),
          deal as (
            insert into deals (
              id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, canon_version,
              measurement_days, attribution_days, accepted_at, promo_code, link_mode, founder_note, confirm_by
            )
            select ${change.dealId}::uuid, v.offer_id, null, v.startup_id, ${change.creatorId}::uuid, ${change.dealStatus},
                   v.terms_snapshot, v.terms_hash, v.canon_version, o.measurement_days, o.attribution_days,
                   ${iso(change.now)}::timestamptz, v.promo_code, o.link_mode, v.founder_note, ${iso(change.confirmBy)}::timestamptz
            from valid v join offers o on o.id = v.offer_id
            where exists (select 1 from invite)
            returning id
          ),
          log_invite as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${change.actorUserId}::uuid, 'user', 'invite.accept', 'deal_invite', invite.id,
                   jsonb_build_object('status', 'pending'), jsonb_build_object('status', 'accepted', 'deal_id', ${change.dealId}::text), ${change.requestId}
            from invite
          ),
          log_deal as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${change.actorUserId}::uuid, 'user', 'deal.create', 'deal', deal.id, null,
                   jsonb_build_object('status', ${change.dealStatus}::text, 'via', 'invite'), ${change.requestId}
            from deal
          ),
          log_offer as (
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            select ${change.actorUserId}::uuid, 'user', 'offer.transition', 'offer', slot.id,
                   jsonb_build_object('status', ${change.offerFrom}::text),
                   jsonb_build_object('status', slot.new_status, 'slots_filled', slot.new_filled), ${change.requestId}
            from slot where slot.new_status = ${change.offerFilledTo}
          )
          select id from deal
        `);
        const created = rowsOf(result)[0];
        return created ? { dealId: String(created.id) } : null;
      } catch (error) {
        throw uniqueViolationOf(error) ?? error;
      }
    },

    async expirePending(input): Promise<string[]> {
      const result = await db.execute(sql`
        with due as (
          select id from deal_invites where status = 'pending' and expires_at <= ${iso(input.now)}::timestamptz
          order by expires_at limit ${input.limit} for update skip locked
        ),
        moved as (
          update deal_invites set status = 'expired', decided_at = ${iso(input.now)}::timestamptz, invitee_email = null
          from due where deal_invites.id = due.id and deal_invites.status = 'pending'
          returning deal_invites.id
        ),
        blanked as (
          update notifications_outbox set payload = '{}'::jsonb
          from moved where notifications_outbox.idempotency_key like 'invite:' || moved.id::text || ':send:%'
        ),
        logged as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'invite.expire', 'deal_invite', moved.id,
                 jsonb_build_object('status', 'pending'), jsonb_build_object('status', 'expired'), ${input.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).map((row) => String(row.id));
    },

    // The email lane calls this after it has opened the sealed token and sent the email.
    async blankOutboxPayload(idempotencyKey: string): Promise<void> {
      await db.execute(sql`update notifications_outbox set payload = '{}'::jsonb where idempotency_key = ${idempotencyKey}`);
    },

    async findUserEmail(userId: string): Promise<string | null> {
      const rows = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
      return rows[0]?.email ?? null;
    },

    async findCreatorByUser(userId: string): Promise<{ id: string } | null> {
      const rows = await db.select({ id: creators.id }).from(creators).where(eq(creators.userId, userId)).limit(1);
      return rows[0] ?? null;
    },

    async findAdultAttestedAt(userId: string): Promise<Date | null> {
      const rows = await db.select({ at: users.adultAttestedAt }).from(users).where(eq(users.id, userId)).limit(1);
      return rows[0]?.at ?? null;
    },

    async createCreator(creator: NewCreator): Promise<void> {
      try {
        await db.transaction(async (tx) => {
          await tx.insert(creators).values({ id: creator.id, userId: creator.userId, handle: creator.handle, displayName: creator.displayName });
          await tx.update(users).set({ adultAttestedAt: creator.adultAttestedAt }).where(eq(users.id, creator.userId));
          await tx.execute(sql`
            insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
            values (${creator.userId}::uuid, 'user', 'creator.create', 'creator', ${creator.id}::uuid, null,
                    jsonb_build_object('handle', ${creator.handle}::text, 'via', 'invite'), ${creator.requestId})
          `);
        });
      } catch (error) {
        throw uniqueViolationOf(error) ?? error;
      }
    },
  };
}
