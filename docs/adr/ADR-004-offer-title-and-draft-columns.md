# ADR-004: Offer title at publish, and nullable offer columns while draft

| | |
|---|---|
| **Status** | **Accepted as a decision.** Founder ruling R3, 3 December 2026. **The PRD text does not yet say this. PRD §1.5 change control was approved on 4 December 2026 (R31, [ADR-032](ADR-032-prd-change-control-approved.md)); the PRD edit itself is not yet made.** |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R3 (OQ-11, 15): offers get a required title at publish, prefilled from the product name. Offer columns are nullable while status is draft, with a database check that they are required once published." |
| **Resolves** | OQ-11 (title part). OQ-15 (NOT NULL part) |
| **Changes PRD text?** | **Yes.** PRD §10.4.2 `offers` declares these columns NOT NULL. |

## 1. Context

*Requirement.* PRD `offers.title` and ten other columns are NOT NULL with no default. FES-001 §10.3, §15.6 and §16.6 save a server draft on every section completion. A half-complete builder cannot be stored under the PRD schema (OQ-15). The FES builder never asks for an offer title (OQ-11).

*Existing implementation.* `src/db/schema/offers.ts` declares `title` and the other columns `.notNull()`. `src/server/offers/service.ts` builds the slug from `input.title` at draft creation.

## 2. Decision

*Approved decision.*

1. **Title.** `offers.title` is required to publish. The builder prefills it from the product name (`startups.name`). The founder may edit it.
2. **Nullable while draft.** These columns become nullable: `title`, `product_url`, `objective`, `deliverable_type`, `audience_problem`, `must_show`, `no_go`, `platforms`, `usage_rights`, `terms`, `slots_total`. This is the Architect's reading of "offer columns": the eleven NOT NULL columns with no default. Columns that have defaults are unchanged.
3. **Database check.** A table CHECK requires all eleven to be non-null once the offer is not a draft:

```sql
alter table offers add constraint offers_published_complete_check check (
  status = 'draft' or (
    title is not null and product_url is not null and objective is not null
    and deliverable_type is not null and audience_problem is not null
    and must_show is not null and no_go is not null and platforms is not null
    and usage_rights is not null and terms is not null and slots_total is not null
  )
);
```

4. **"Published" means any status other than `draft`.** That includes `pending_payment`, because `draft` to `pending_payment` already requires `validateTerms` to pass (PRD §10.5.1). This reading is the Architect's. `pending_payment` back to `draft` (T14) stays legal.
5. Per-column CHECKs (length, enum, cardinality) are unchanged. SQL treats a NULL as passing them, so completeness is enforced only by the new CHECK.
6. Content validity (`validateTerms`, title length) is checked by the publish transition, not by the CHECK.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Keep NOT NULL and store partial drafts in a separate table | Founder chose nullable columns |
| Keep NOT NULL and store drafts only in the browser | Loses FES server-draft behaviour |
| Placeholder values (empty strings) | Defeats the completeness check |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: it keeps one `offers` table and moves the completeness rule into the database, so a bug in the publish code cannot publish an incomplete offer.

## 5. Consequences

- A new migration is needed (append-only): drop NOT NULL on the eleven columns, add the CHECK. Existing rows are complete, so the CHECK validates. Backend updates `src/db/schema/offers.ts`.
- The domain needs a draft type with nullable fields and a publishable type with required fields.
- Title bounds are still OQ-10 (PRD 5 to 100, FES 8 to 80). `startups.name` can be as short as 2 characters, so a prefilled title can fail the minimum. The builder must show the error, not pad the value.
- `slug` stays NOT NULL UNIQUE. A draft may have no title, so the draft slug cannot come from the title, which is what `service.ts` does today. PRD §10.5.1 already says the slug is final at publish. Logged as OQ-51.
- `POST /offers` with a full body is the PRD contract. Whether it accepts a partial body, or a draft is created empty and filled by `PATCH`, is a Backend and PRD matter. Recommendation: create empty, fill by `PATCH`.

## 6. Risks

| Risk | Note |
|---|---|
| A status added later is treated as "published" by default | Intended. The CHECK is written as `status = 'draft' or ...` |
| Application code that assumes non-null fields | Types will force handling; QA adds a test that a draft with nulls cannot reach `pending_payment` or `live` |

## 7. Not decided by this ruling

- Concurrent-edit detection and checkout "bound to the draft revision" need `updated_at` or a revision column. The PRD has neither. OQ-15 stays open for that part, and so does OQ-24.
- The builder's required "Pitch" versus optional `startups.pitch` (rest of OQ-11).

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R3). PRD change control pending | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
