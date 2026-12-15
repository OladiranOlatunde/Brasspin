import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import type { Metrics } from "@/server/domain/settlement/types";
import type {
  BlockChange,
  DueDeal,
  FindDue,
  IssueChange,
  LapseChange,
  LoadMetrics,
  RouteChange,
  StatementRunRepository,
} from "@/server/statements/repository";

// The only module that writes the SQL of the statement run. Every write is ONE statement (the
// neon-http driver has no interactive transactions): it moves the deal only `where status = from`,
// and the settlement, audit rows and notices are inserted from the moved row, so they exist if and
// only if the move happened. A repeat finds the deal already moved and writes nothing.

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

const iso = (date: Date) => date.toISOString();
const dateOf = (value: unknown): Date | null => (value === null || value === undefined ? null : new Date(value as string | Date));
const num = (value: unknown): number => Number(value ?? 0);

export function createDrizzleStatementRunRepository(db: Pick<Database, "execute">): StatementRunRepository {
  return {
    async findDue(query: FindDue): Promise<DueDeal[]> {
      const dueColumn = query.status === "awaiting_founder_review" ? sql`review_deadline` : sql`settle_after`;
      const result = await db.execute(sql`
        select id, status, terms_snapshot, terms_hash, canon_version, settle_after, review_deadline,
               founder_decision_accept_reported, terms_snapshot #>> '{bonus,conversions,event}' as conversion_event
        from deals
        where status = ${query.status} and ${dueColumn} is not null and ${dueColumn} <= ${iso(query.dueBy)}::timestamptz
        order by ${dueColumn}, id
        limit ${query.limit}
      `);
      return rowsOf(result).map((row) => ({
        id: String(row.id),
        status: String(row.status),
        termsSnapshot: row.terms_snapshot,
        termsHash: String(row.terms_hash),
        canonVersion: num(row.canon_version),
        settleAfter: dateOf(row.settle_after),
        reviewDeadline: dateOf(row.review_deadline),
        founderAcceptsReported: row.founder_decision_accept_reported === null ? null : Boolean(row.founder_decision_accept_reported),
        conversionEvent: row.conversion_event === null || row.conversion_event === undefined ? null : String(row.conversion_event),
      }));
    },

    // Views: the latest snapshot of each post taken no later than its deliverable's window end plus
    // the grace. Conversions: counted events of the terms' event type inside each approved
    // deliverable's window, received no later than the window end plus the grace (PRD 10.7.4).
    async loadMetrics(query: LoadMetrics): Promise<Metrics> {
      const grace = sql`(${query.graceMs}::bigint * interval '1 millisecond')`;
      const deliverables = rowsOf(
        await db.execute(sql`
          select id, status = 'approved' as approved from deliverables where deal_id = ${query.dealId}::uuid order by seq, id
        `),
      );
      const posts = rowsOf(
        await db.execute(sql`
          select p.deliverable_id, p.platform, s.views, s.verification
          from deliverable_posts p
          join deliverables d on d.id = p.deliverable_id
          join deals dl on dl.id = d.deal_id
          join lateral (
            select m.views, m.verification from metric_snapshots m
            where m.post_id = p.id
              and m.taken_at <= d.first_posted_at + (dl.measurement_days * interval '1 day') + ${grace}
            order by m.taken_at desc, m.id desc
            limit 1
          ) s on true
          where d.deal_id = ${query.dealId}::uuid
          order by p.id
        `),
      );
      let verified = 0;
      let creatorReported = 0;
      if (query.conversionEvent !== null) {
        const [counts] = rowsOf(
          await db.execute(sql`
            select count(*) filter (where coalesce(c.evidence_class, '') <> 'creator_reported') as verified,
                   count(*) filter (where c.evidence_class = 'creator_reported') as creator_reported
            from conversion_events c
            join tracking_links l on l.id = c.link_id
            join deliverables d on d.id = l.deliverable_id
            join deals dl on dl.id = d.deal_id
            where d.deal_id = ${query.dealId}::uuid
              and d.status = 'approved'
              and d.first_posted_at is not null
              and c.event_type = ${query.conversionEvent}
              and c.excluded_reason is null
              and c.occurred_at >= d.first_posted_at
              and c.occurred_at < d.first_posted_at + (dl.measurement_days * interval '1 day')
              and c.received_at <= d.first_posted_at + (dl.measurement_days * interval '1 day') + ${grace}
          `),
        );
        verified = num(counts?.verified);
        creatorReported = num(counts?.creator_reported);
      }
      return {
        deliverables: deliverables.map((row) => ({
          deliverableId: String(row.id),
          approved: Boolean(row.approved),
          posts: posts
            .filter((post) => post.deliverable_id === row.id)
            .map((post) => ({
              platform: String(post.platform) as Metrics["deliverables"][number]["posts"][number]["platform"],
              views: num(post.views),
              verification: String(post.verification) as Metrics["deliverables"][number]["posts"][number]["verification"],
            })),
        })),
        conversions: { verified, creatorReported },
      };
    },

    async lapse(change: LapseChange): Promise<boolean> {
      const result = await db.execute(sql`
        with moved as (
          update deals set status = ${change.to}
          where id = ${change.dealId}::uuid and status = ${change.from}
          returning id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deal.transition', 'deal', moved.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text, 'event', 'lapse_no_approved'),
                 ${change.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },

    async routeToReview(change: RouteChange): Promise<boolean> {
      const result = await db.execute(sql`
        with moved as (
          update deals set status = ${change.to}, review_deadline = ${iso(change.reviewDeadline)}::timestamptz
          where id = ${change.dealId}::uuid and status = ${change.from}
          returning id, startup_id
        ),
        notice as (
          insert into notifications_outbox (idempotency_key, to_email, template, payload, send_after, status)
          select 'E-14:deal:' || moved.id::text || ':v1', u.email, 'E-14',
                 jsonb_build_object('deal_id', moved.id::text, 'review_deadline', ${iso(change.reviewDeadline)}::text),
                 ${iso(change.now)}::timestamptz, 'queued'
          from moved join startups s on s.id = moved.startup_id join users u on u.id = s.owner_user_id
          on conflict (idempotency_key) do nothing
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deal.transition', 'deal', moved.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text, 'event', 'route_to_review',
                                    'review_deadline', ${iso(change.reviewDeadline)}::text,
                                    'excluded_would_add_cents', ${change.wouldAddCents}::bigint),
                 ${change.requestId}
          from moved
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },

    async issue(change: IssueChange): Promise<boolean> {
      const s = change.settlement;
      const event = change.step === "settle" ? "issue_statement" : "review_deadline_elapsed";
      const result = await db.execute(sql`
        with moved as (
          update deals
          set status = ${change.to},
              founder_decision_accept_reported = case when ${change.recordFounderDecision}::boolean
                then ${change.acceptCreatorReported}::boolean else founder_decision_accept_reported end
          where id = ${change.dealId}::uuid and status = ${change.from} and terms_hash = ${change.termsHash}
          returning id, startup_id, creator_id
        ),
        made as (
          insert into settlements (id, deal_id, version, terms_hash, canon_version, inputs, inputs_hash, lines,
                                   base_cents, bonus_cents, total_cents, excluded_would_add_cents, issued_at)
          select ${change.settlementId}::uuid, moved.id, 1, ${change.termsHash}, ${change.canonVersion}::smallint,
                 ${JSON.stringify(change.inputs)}::jsonb, ${s.inputsHash}, ${JSON.stringify(s.lines)}::jsonb,
                 ${s.baseCents}::bigint, ${s.bonusCents}::bigint, ${s.totalCents}::bigint,
                 ${s.excludedCreatorReportedWouldAddCents}::bigint, ${iso(change.now)}::timestamptz
          from moved
          returning id
        ),
        notices as (
          insert into notifications_outbox (idempotency_key, to_email, template, payload, send_after, status)
          select 'E-15:deal:' || moved.id::text || ':v1:' || r.role, r.email, 'E-15',
                 jsonb_build_object('deal_id', moved.id::text, 'settlement_id', ${change.settlementId}::text, 'version', 1),
                 ${iso(change.now)}::timestamptz, 'queued'
          from moved
          join lateral (
            select 'founder' as role, u.email from startups s join users u on u.id = s.owner_user_id where s.id = moved.startup_id
            union all
            select 'creator', u.email from creators c join users u on u.id = c.user_id where c.id = moved.creator_id
          ) r on true
          on conflict (idempotency_key) do nothing
        ),
        log_deal as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'deal.transition', 'deal', moved.id,
                 jsonb_build_object('status', ${change.from}::text),
                 jsonb_build_object('status', ${change.to}::text, 'event', ${event}::text),
                 ${change.requestId}
          from moved
        ),
        log_settlement as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'settlement.issue', 'settlement', made.id, null,
                 jsonb_build_object('deal_id', ${change.dealId}::text, 'version', 1,
                                    'total_cents', ${s.totalCents}::bigint, 'inputs_hash', ${s.inputsHash}::text,
                                    'terms_hash', ${change.termsHash}::text,
                                    'accept_creator_reported', ${change.acceptCreatorReported}::boolean),
                 ${change.requestId}
          from made
        )
        select id from moved
      `);
      return rowsOf(result).length > 0;
    },

    async flagBlocked(change: BlockChange): Promise<boolean> {
      // INV-13 is the rule code for a terms hash mismatch; the other two reasons are the settlement guard's.
      const rule = change.reason === "terms_hash_mismatch" ? "INV-13" : "US-10";
      const result = await db.execute(sql`
        with flagged as (
          insert into integrity_flags (rule_code, severity, entity_type, entity_id, details)
          select ${rule}, 'high', 'deal', ${change.dealId}::uuid,
                 jsonb_build_object('reason', ${change.reason}::text, 'detail', ${change.detail}::text)
          where not exists (
            select 1 from integrity_flags f
            where f.entity_type = 'deal' and f.entity_id = ${change.dealId}::uuid and f.rule_code = ${rule}
              and f.status = 'open' and f.details ->> 'reason' = ${change.reason}::text
          )
          returning id
        ),
        log as (
          insert into audit_log (actor_user_id, actor_kind, action, entity_type, entity_id, before, after, request_id)
          select null, 'system', 'statement.blocked', 'deal', ${change.dealId}::uuid, null,
                 jsonb_build_object('reason', ${change.reason}::text, 'rule', ${rule}::text), ${change.requestId}
          from flagged
        )
        select id from flagged
      `);
      return rowsOf(result).length > 0;
    },
  };
}
