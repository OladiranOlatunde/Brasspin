import { BRAND } from "@/config/brand";

// Mirrors PRD 10.3 (C-xx). Only constants a merged feature needs are here; add the rest
// as features need them. A value changes only with founder approval (FES-001 ER-09).

// C-01: founders whose first listing is free (Founding Partner).
export const FOUNDING_COHORT_SIZE = 30;

// C-02: USD cents.
export const LISTING_PRICE_CENTS = 3900;

// C-03
export const LISTING_DAYS = 30;

// C-14
export const MAX_SLOTS_PER_OFFER = 10;

// C-15
export const MAX_ANGLE_CARDS = 3;

// C-16: USD cents. The PRD adds "unless rev-share-only", a pay mode that is also a V1
// non-goal (OQ-26), so it is enforced for every offer.
export const MIN_BASE_CENTS = 2500;

// C-17: USD cents ($10,000).
export const MAX_TOTAL_CAP_CENTS = 1_000_000;

// C-18
export const MAX_DELIVERABLES_PER_DEAL = 30;

// C-24
export const MAGIC_LINK_TTL_MINUTES = 15;

// PRD 10.6.1: `?limit=20&cursor=...`. The PRD gives no maximum page size.
export const PAGE_SIZE_DEFAULT = 20;
export const PAGE_SIZE_MAX = 50;

// PRD F-01: "Session 30 days rolling". The PRD gives this no C-xx number.
export const SESSION_MAX_AGE_DAYS = 30;

// How often an active session's expiry is pushed forward (Auth.js `updateAge`).
// The PRD does not specify it; one day keeps writes low and still gives a 30-day rolling window.
export const SESSION_REFRESH_HOURS = 24;

// C-53: how long a creator has to confirm the frozen terms before the slot reopens.
export const TERMS_CONFIRM_HOURS = 72;

// NOT IN THE PRD (gap OQ-14, default proposed for the founder): the PRD stores no per-deliverable
// due dates, so on confirmation deliverable number N is due N x this many days after the creator
// confirms. Deadline extensions (F-45) move it later; a stored schedule would replace it.
export const DELIVERABLE_SPACING_DAYS = 7;

// Not in the PRD: bounds how many links a single application can carry. US-04 says "one or more links to my work".
export const MAX_WORK_LINKS = 5;
// "Top audience countries (up to 3)" on an application (PRD US-04); mirrors the CHECK on creators.
export const MAX_AUDIENCE_COUNTRIES = 3;
// "Formats I produce" is a multi-select; the PRD gives no cap. Assumed, so a request is bounded.
export const MAX_CREATOR_FORMATS = 10;

// C-20: a second open of the same link by the same visitor inside this window is not a unique click.
export const CLICK_DEDUPE_MINUTES = 30;

// Rate limits (PRD 11.3, ADR-016). The PRD gives no C-xx numbers for them.
// Sign-in link: 5 per hour per email and 20 per hour per IP.
export const SIGNIN_LIMIT_PER_EMAIL_PER_HOUR = 5;
export const SIGNIN_LIMIT_PER_IP_PER_HOUR = 20;
// "Public pages 120/min/IP" is the only per-IP figure the PRD gives. It is reused for the whole
// /api/v1 surface because the PRD names no other number for it (see the PR).
export const API_LIMIT_PER_IP_PER_MINUTE = 120;
// "Public pages 120/min/IP" (PRD 11.3), enforced in src/middleware.ts on the pages listed in
// src/server/rate-limit/public-pages.ts. The same figure as the API limit, counted separately.
export const PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE = 120;
// "Application 20/day/user" (PRD 11.3). The limiter supports it; wiring it needs the applications API.
export const APPLICATION_LIMIT_PER_USER_PER_DAY = 20;
// The longest window is a day. Older counter rows are dead weight and are deleted.
export const RATE_LIMIT_RETENTION_HOURS = 48;

// Idempotency-Key (OQ-56, ADR-016 section 2.3). "Repeats within 24 hours return the original result"
// (PRD 10.6.1). A request still running after IDEMPOTENCY_IN_FLIGHT_SECONDS is treated as dead (the
// function was killed), so a crash cannot lock a key for a day. Assumed: the PRD gives no figure.
export const IDEMPOTENCY_KEY_TTL_HOURS = 24;
export const IDEMPOTENCY_IN_FLIGHT_SECONDS = 60;
export const IDEMPOTENCY_KEY_MAX_LENGTH = 255;

// The window each limit is counted over. A fixed window aligned to the epoch, per ADR-016.
export const RATE_LIMIT_SIGNIN_WINDOW_MS = 60 * 60 * 1000;
export const RATE_LIMIT_API_WINDOW_MS = 60 * 1000;
export const RATE_LIMIT_APPLICATION_WINDOW_MS = 24 * 60 * 60 * 1000;

// C-05: a submitted application nobody decided closes by itself after this many days (tick T1).
export const APPLICATION_AUTO_CLOSE_DAYS = 7;
// PRD 10.5.1: an offer that reaches its listing end with no applications is extended once, by 30 days.
export const LISTING_EXTENSION_DAYS = 30;
// PRD 10.11: the tick has a 55-second budget. A step that has not started when it is spent waits for the next tick.
export const TICK_BUDGET_MS = 55_000;
// How many rows one step handles per tick, so one step cannot use the whole budget. The rest wait for the next tick.
export const TICK_BATCH_SIZE = 200;
// The YouTube live check may use at most this much of the tick's 55 seconds, measured from the start of the step.
// Each call has its own 5-second timeout, so one outage could otherwise keep the later steps (invite expiry,
// terms expiry, offer maintenance) from running. Posts not reached stay due and are checked on the next tick.
export const YOUTUBE_LIVE_CHECK_MAX_MS = 25_000;

// US-06: a posted deliverable the founder does not review is approved after 3 days, and a requested
// fix the creator does not resubmit is rejected after 3 days. The PRD gives these no C-number.
export const DELIVERABLE_REVIEW_SILENCE_DAYS = 3;
export const DELIVERABLE_FIX_SILENCE_DAYS = 3;

// F-45 (C-54, C-55): a creator may ask once per deliverable for up to 7 more days. A founder who
// does not answer within 48 hours auto-grants up to 3 days. The 3 is written in F-45's text and has
// no C-number.
export const EXTENSION_MAX_DAYS = 7;
export const EXTENSION_AUTO_GRANT_HOURS = 48;
export const EXTENSION_AUTO_GRANT_MAX_DAYS = 3;

// PRD 10.7.4 rule 3 (C-52): an event that falls inside a measurement window and arrives up to 48 hours
// after it ends still counts, so the statement run (tick T8) waits that long past settle_after.
export const LATE_EVENT_GRACE_HOURS = 48;
// PRD 10.5.3 and 10.7.2: the founder has 3 days to accept or exclude creator-reported numbers; on
// silence the decision is "exclude" (tick T9). The PRD gives the 3 no C-number.
export const STATEMENT_REVIEW_DAYS = 3;
// PRD C-12, C-13 and tick T10: an unpaid statement gets a reminder (E-17) 7 days after it was issued,
// and a `payment_overdue` reliability event plus an overdue notice at 14 days.
export const PAYMENT_REMINDER_DAYS = 7;
export const PAYMENT_OVERDUE_DAYS = 14;

// Founder decision (5 Dec 2026): only YouTube posts are checked automatically, through the
// official API. A post is checked while it is younger than 7 days; a check that did not find it
// live (or could not ask) is repeated after 6 hours. Neither number is in the PRD.
export const LIVE_CHECK_MAX_AGE_DAYS = 7;
export const LIVE_CHECK_RECHECK_HOURS = 6;

// How long a signed sign-in return path stays valid (R24, ADR-025). The magic link itself lasts
// C-24 (15 minutes); an hour leaves room for a slow inbox. OQ-61 leaves the value open.
export const RETURN_TO_TTL_MINUTES = 60;

// Invite-first deals (founder decisions, 5 Dec 2026; ADR-038 proposed). A 256-bit single-use token,
// stored hashed; valid 7 days from the latest send; at most 10 pending invites per offer. An
// invite that is not accepted never creates a deal: it becomes `expired`.
export const INVITE_TOKEN_BYTES = 32;
export const INVITE_TTL_DAYS = 7;
export const INVITE_MAX_PENDING_PER_OFFER = 10;
// The values below follow ADR-038 section 4.3 (proposal values, open decision OQ-68); the founder
// did not set them.
export const INVITE_MAX_SENDS = 3;
export const INVITE_RESEND_COOLDOWN_MINUTES = 60;
export const INVITES_PER_FOUNDER_PER_DAY = 20;
export const INVITES_PER_ADDRESS_PER_DAY = 3;
// Looking up, declining or stopping by token, per address per minute (a guess-the-token limit).
export const INVITE_TOKEN_LOOKUPS_PER_IP_PER_MINUTE = 30;
// Sign-in link for an invite (ruling 14): at most this many emails per invite token and per client address
// per hour. A request over either limit still gets the usual 202 and sends nothing. Proposal values; the
// founder did not set them. The sign-in limit per address (SIGNIN_LIMIT_PER_EMAIL_PER_HOUR) also applies.
export const INVITE_SIGNIN_LINK_PER_TOKEN_PER_HOUR = 3;
export const INVITE_SIGNIN_LINK_PER_IP_PER_HOUR = 10;

// ADR-035 (approved by the founder): two paid passes, no tiers. These constants are the only place
// the prices and limits appear; copy and tests read them from here. A change needs the founder.
// The three dormant constants above (FOUNDING_COHORT_SIZE, LISTING_PRICE_CENTS, LISTING_DAYS) are
// kept, not deleted, but nothing reads them any more: the free-listing publish path is removed (B-4).
// USD cents.
export const CAMPAIGN_PASS_PRICE_CENTS = 4900;
// One launch: one offer, at most this many deals.
export const CAMPAIGN_PASS_MAX_DEALS = 5;
// USD cents.
export const FOUNDING_ANNUAL_PRICE_CENTS = 19_900;
// The first founders to buy it. Seats are numbered 1 to this value.
export const FOUNDING_ANNUAL_SEATS = 20;
export const FOUNDING_ANNUAL_MONTHS = 12;
// Deals one Founding Annual Pass allows in its months (ADR-039, founder rulings: 6 Dec "It is 20 deals", raised to 30 on 7 Dec).
// Stored on the pass row at purchase, so a later change here does not alter a pass already sold.
export const FOUNDING_ANNUAL_MAX_DEALS = 30;
// A seat is held this long while a founder pays, then freed (ADR-035 section 2.6, proposal).
export const PASS_SEAT_HOLD_MINUTES = 30;
// A Campaign Pass checkout nobody paid for is failed after this many days (the C-33 value applied to passes).
export const PASS_PENDING_EXPIRY_DAYS = 7;
// The most passes an operator may ever give for nothing (amount 0). Enforced in code and under a lock in the
// same transaction as the grant, so simultaneous grants cannot pass it.
export const COMP_PASS_MAX = 10;
// Webhook timestamps older or newer than this are refused (replay protection).
export const WEBHOOK_TOLERANCE_SECONDS = 300;
// Checkout creation per founder, so a script cannot open thousands of checkouts.
export const PASS_CHECKOUTS_PER_FOUNDER_PER_DAY = 10;

// ---- Database pool (ADR-041). One pool per process, created on first use.
// 10 connections: one Node process serving requests plus the tick, well under a small managed Postgres limit (about 97).
export const DB_POOL_MAX = 10;
// Idle connections close after 30 seconds, so a quiet instance gives them back.
export const DB_POOL_IDLE_TIMEOUT_MS = 30_000;
// Waiting for a free connection fails after 5 seconds, so a saturated pool shows as an error and not a hang.
export const DB_POOL_CONNECTION_TIMEOUT_MS = 5_000;
// The server cancels any statement running longer than 15 seconds (set once per connection, not per query).
export const DB_STATEMENT_TIMEOUT_MS = 15_000;

// ---- Email outbox sender (PRD T15, F-21) ----
// Resend's free plan allows 100 emails a day. EMAIL_DAILY_CAP overrides this (a paid plan raises it).
export const OUTBOX_DAILY_CAP_DEFAULT = 100;
export const OUTBOX_DAILY_CAP_MAX = 100_000;
// PRD T15 and data-model 4.22: at most 3 attempts, then the row is failed.
export const OUTBOX_MAX_ATTEMPTS = 3;
// Delay after the nth failed attempt: base * factor^(n-1), capped, then +-jitter. A default taken
// without a PRD value: 30 minutes after the first failure, 60 after the second, at most 6 hours, +-20 percent.
export const OUTBOX_BACKOFF_BASE_MS = 30 * 60 * 1000;
export const OUTBOX_BACKOFF_FACTOR = 2;
export const OUTBOX_BACKOFF_MAX_MS = 6 * 60 * 60 * 1000;
export const OUTBOX_BACKOFF_JITTER = 0.2;
// Rows one run may send. The rest wait for the next tick.
export const OUTBOX_BATCH_SIZE = 50;
// A send that has not answered by then counts as a retryable failure (the idempotency key makes the retry safe).
export const OUTBOX_TRANSPORT_TIMEOUT_MS = 10_000;
// Priority by kind: transactional mail first (sign-in link E-01 and invitations), digests and
// cold outreach (E-22, E-25) last, everything else between. Inside a priority, oldest first.
export const OUTBOX_TRANSACTIONAL_TEMPLATES = ["invite.send", "E-01"] as const;
export const OUTBOX_BULK_TEMPLATES = ["E-22", "E-25"] as const;
// Only one sender at a time holds this transaction-level advisory lock; it is what makes the daily cap exact.
export const OUTBOX_SENDER_LOCK_KEY = 5_150_021;

// Mark paid (PRD US-11): founder attempts per hour. Default, logged in docs/architecture/open-questions.md.
export const MARK_PAID_PER_FOUNDER_PER_HOUR = 30;

// Acknowledgement and dispute (PRD 10.5.3, 10.5.5; tick T11). After the founder marks a deal paid
// the creator has 7 days to acknowledge or dispute; after that the tick moves it to
// completed_unacknowledged with no receipt (founder ruling 1, 7 Dec 2026).
export const ACKNOWLEDGEMENT_WINDOW_DAYS = 7;
// "note <= 300" (backend-1 slice 7). Counted in characters after trimming and stripping controls.
export const DISPUTE_NOTE_MAX_CHARS = 300;
// Dispute notices go here as well as to both parties (founder ruling 11, 7 Dec 2026). The support
// address is `hello@` plus the product name and `.co` (ruling 9); the name comes from BRAND.
export const SUPPORT_EMAIL = `hello@${BRAND.name}.co`;
// Assumed: the PRD gives no figure. Per creator, per action, per hour.
export const DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR = 20;
