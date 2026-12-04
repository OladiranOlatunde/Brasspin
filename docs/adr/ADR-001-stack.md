# ADR-001: Technology stack

| | |
|---|---|
| **Status** | **Proposed.** The founder has not confirmed the stack (PRD Appendix C, O-1). PRD D-01 is marked "Default; founder may override", and D-32 is marked "Default; founder confirms (O-1)". `AGENTS.md` §3 treats option A as active. This ADR records that default. It does not make it an approved decision. |
| **Date** | 2 December 2026 |
| **Author** | Principal Software Architect |
| **Decision ID** | PRD D-01 (resolved by the options table in PRD §10.2.1; restated as D-32) |
| **Governing sources** | PRD v1.3 §10.1, §10.2, §10.2.1, §10.17; FES-001 v1.1 §4; `AGENTS.md` §3 and Appendix A |
| **Approval** | Founder approval pending (O-1). Until it arrives, no one may describe this stack as approved. |

Claim tags used below follow `AGENTS.md` §2: *requirement*, *approved decision*, *proposal*, *open decision*, *unverified assumption*.

---

## 1. Context

*Requirement (PRD §1.1, §10.2.1).* Brasspin V1 is built in a 14-day window (1 to 14 December 2026) by one person plus AI coding agents. The decision criterion in the PRD is "reliably shipping one builder plus AI coding agents in 14 days", not preference.

*Requirement (PRD §10).* The product spec, data model, state machines, API contracts and the settlement engine are stack-independent. Only PRD §10.2 and §10.16 change if the stack changes. The settlement reference code in Appendix E ports one-to-one.

*Requirement (PRD §10.2.1).* Three stacks were proposed in the working documents:

| Option | Summary |
|---|---|
| A | Next.js 15 + TypeScript full stack, PostgreSQL (Neon), Drizzle, Auth.js, one app |
| B | Next.js + Supabase (Postgres, Auth, RLS, Storage) on Vercel |
| C | Next.js frontend + Django/DRF backend + Celery/Redis |

## 2. Decision

*Default, pending founder confirmation (O-1).* Use **option A**: a **modular monolith**, one deployable web app, one database, one scheduled tick.

| Layer | Choice | Source |
|---|---|---|
| Language | TypeScript 5, strict | PRD §10.2 |
| Web framework | Next.js 15 (App Router), React 19 | PRD §10.2 |
| Styling and UI kit | Tailwind CSS 4, shadcn/ui (`new-york`, on Radix UI), `lucide-react`, `tw-animate-css` | PRD §10.2, FES-001 §4.1 |
| UI helpers | Vaul, cmdk, Sonner, `motion`, `next-themes` | PRD §10.2, FES-001 §4 |
| Forms and client data | React Hook Form + Zod resolver, TanStack Query, `nuqs`, minimal Zustand, `date-fns`, `react-dropzone`, `browser-image-compression` | PRD §10.2, FES-001 §4.2 |
| Fonts | Geist Sans, Geist Mono, Instrument Serif via `next/font` | PRD §10.2, FES-001 §4.1 |
| PWA | Serwist, `app/manifest.ts` | PRD §10.2, FES-001 §13 |
| Validation | Zod | PRD §10.2 |
| Database | PostgreSQL 16 (Neon or equivalent managed Postgres, pooled connections) | PRD §10.2 |
| ORM and migrations | Drizzle ORM + drizzle-kit | PRD §10.2 |
| Auth | Auth.js v5 (email magic link via Resend, plus Google), database sessions | PRD §10.2, §10.10 |
| Email | Resend + React Email, outbox pattern | PRD §10.2 |
| Listing payments | Polar (hosted checkout and webhooks) via `@polar-sh/sdk`; Polar is Merchant of Record | PRD §10.2, D-06 |
| File storage | Cloudflare R2 via S3-compatible SDK, presigned URLs, private bucket | PRD §10.2 |
| Share images | `next/og` | PRD §10.2 |
| Errors, analytics, logs | Sentry, PostHog, pino (JSON) | PRD §10.2 |
| Hosting | Vercel on a plan that permits commercial use and the 5-minute cron; fallback is a GitHub Actions scheduled workflow, or a small always-on worker, calling the tick | PRD §10.2, §10.2.1 hosting rule |
| Uptime | UptimeRobot on `/api/health` and `/try/healthcheck` | PRD §10.2 |
| Testing | Vitest, fast-check, Playwright, `@axe-core/playwright`, MSW | PRD §10.2, §10.15 |
| Lint and format | ESLint, Prettier | PRD §10.2 |

Architectural shape that holds under any option (PRD §10.1, §10.2.1):

1. **Pure core, thin shell.** Business rules live in `/lib/domain` as pure functions with no I/O. I/O lives in `/lib/services`.
2. **Everything time-based is one tick**: `POST /api/cron/tick` every 5 minutes, idempotent, safe to retry.
3. **Append-only for trust data**: settlements, confirmations, receipts and audit rows are never updated in place.
4. **Idempotency wherever money or events are involved**, enforced by unique constraints.
5. **Explicit over clever.** Each state transition is a named function that writes an `audit_log` row. No direct `UPDATE ... SET status`.
6. The browser never holds provider secrets.

Package names and versions have **not** been verified against the registry. This ADR is docs-only. PRD §10 requires that verification on Day 1 before install.

## 3. What this decision rules out

### 3.1 Alternatives not chosen

| Ruled out | Status | Reason recorded in the PRD |
|---|---|---|
| **Option B (Supabase)** as the active stack | Accepted alternate, **not active** unless the founder confirms it (O-1). Never mix A and B. | Tighter vendor coupling; edge and cron limits depend on the Vercel plan; RLS policies still need testing. Swapping needs an ADR, a PRD change (D-32, §10.2, §10.4) and founder approval. The swap map is `AGENTS.md` Appendix A. |
| **Option C (Django/DRF + Celery/Redis)** | **Not for V1** (D-32) | Two languages, two deployments, a queue to operate; slows a 14-day build; duplicate types. Revisit only if the product outgrows one app. |

### 3.2 Technology that needs an ADR before use

*Requirement (PRD §10.2, `AGENTS.md` §3).* All of the following are **not allowed** without an ADR approved by the founder:

- Redux-style state libraries (use server components and React state)
- GraphQL
- tRPC
- websockets
- queue systems
- Docker or Kubernetes
- ORMs other than Drizzle
- UI kits other than shadcn/ui on Radix + Tailwind
- component libraries or icon sets outside FES-001 §4
- any LLM SDK in runtime code
- microservices
- any dependency outside the allowlist (PRD §10.2 plus FES-001 §4)

### 3.3 Practices ruled out by the stack decision

| Ruled out | Source |
|---|---|
| Hand-rolled authentication (use Auth.js) | PRD §10.2 |
| A commercial product on a hobby or free hosting tier whose terms forbid commercial use (for example Vercel Hobby; confirm current terms) | PRD §10.2.1 hosting rule |
| Many cron jobs or a job queue instead of the single tick | PRD §10.1 principle 2 |
| Any LLM in runtime code, and any LLM touching money, identity or trust data | PRD §10.13, D-11 |
| Business rules inside UI components or route files | PRD §10.1, `AGENTS.md` §4 |
| Settlement logic written anywhere other than one pure module | PRD §1.4, `AGENTS.md` §4 |
| Provider secrets in the browser, or in any `NEXT_PUBLIC_` variable | PRD §10.2.1, `AGENTS.md` §6 |

## 4. Rationale

*Requirement (PRD §10.2.1).* Option A is the default because it gives one language, one repo and one deploy. It shares types between the settlement engine, the API and the UI, and it is easy for AI agents to keep consistent. The PRD rates its costs as lower than those of B and C for a 14-day solo build.

*Requirement (PRD §10.17).* A modular monolith avoids operating infrastructure that V1 does not need.

## 5. Consequences

- Authentication wiring and **row-level security are ours to build** and test. `can(user, action, resource)` is the primary check. Postgres RLS (`SET LOCAL app.user_id`) is defence in depth.
- There is one more vendor (Neon) and several external dependencies: Polar, Resend, Cloudflare R2, YouTube Data API.
- Every domain rule must be testable without a database, because it lives in pure modules.
- Any change to this stack after the founder confirms it needs a new ADR, a PRD version bump and Appendix B update, and founder approval (PRD §1.5).

## 6. Risks and unresolved dependencies

| Risk | Where it is tracked |
|---|---|
| The founder has not confirmed the stack | O-1; `open-questions.md` OQ-28 |
| Hosting plan that permits commercial use and the 5-minute tick is unconfirmed | O-19 |
| Polar written approval of the marketplace model is a launch blocker for paid checkout; the fallback is Paddle or another MoR | D-29, O-2, O-18 |
| Stripe read-only attribution may not work as designed; the fallback is signed server events | D-18, O-11 |
| The PRD and FES-001 disagree on source layout, the mutation channel (REST versus server actions) and the `/try/[code]` runtime. These are stack-adjacent and affect how option A is laid out | `open-questions.md` OQ-01, OQ-02, OQ-05, OQ-07 |
| Package versions are unverified | PRD §10 Day-1 check |
| `AGENTS.md` and the task brief place ADRs in different folders | `open-questions.md` OQ-27 |

## 7. Approval record

| Role | Name | Decision | Date |
|---|---|---|---|
| Founder | (pending) | (pending) | (pending) |
| Principal Software Architect | agent | Proposed this record | 2 Dec 2026 |
| QA / Security | (pending review) | | |
