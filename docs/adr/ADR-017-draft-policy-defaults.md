# ADR-017: Draft policy defaults: refunds, support, suspension

| | |
|---|---|
| **Status** | **Accepted as a draft.** Founder ruling R16, 3 December 2026. **Draft pending counsel review (O-21). Nothing here is approved policy or legal text.** |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R16: draft policy defaults, marked draft pending counsel review (O-21): no listing refunds except billing errors; support by email; suspension comes with a notice and an email appeal." |
| **Resolves** | `docs/runbooks/support.md` open item 2 (listing refunds) and `docs/runbooks/disputes.md` open item 3 (suspension and appeal). Not OQ entries |
| **Changes PRD text?** | No. Fills gaps in PRD D-12, §7.11 and EC-23 |

## 1. Context

*Requirement.* PRD D-12: no automatic suspension. §7.11 (rejected tactics): any restriction needs "a transparent, appealable policy and human review". EC-23: a refund on Polar pauses the offer. PRD §3.8: the zero-applicant extension is an extension, never a refund. In-app chat is a V1 non-goal. The runbooks left refunds and suspension undefined. PRD O-9 covers counsel review of the Terms; the ruling cites O-21.

## 2. Decision

*Approved decision, as a draft.* Every line is **[COUNSEL O-21]**.

| Policy | Draft default |
|---|---|
| Listing refunds | No refunds of the $39 listing fee except for billing errors, such as being charged twice or charged an amount other than the listing price. The zero-applicant extension is not a refund. Refunds go through the Merchant of Record. Brasspin never refunds deal money because it never holds it (PRD K3) |
| Support | By email. No chat or phone |
| Suspension | Operator action only (`/ops`, F-23), for illegal or abusive conduct, never automatic (D-12). It comes with a written notice that states the reason and how to appeal. The appeal is made by email and reviewed by a person |

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Refund on request within a window | Founder ruled billing errors only |
| In-app support or chat | V1 non-goal |
| Suspension with a prior warning period | Ruling says the notice comes with the suspension |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Content updates `docs/runbooks/support.md` and `disputes.md`, keeps the `[COUNSEL O-21]` marker, and drafts the Terms and support-page text as templates, not final.
- The support address is not defined anywhere. It must come from config, not be hard-coded. **Founder supplies it.** No response-time promise appears in copy unless the founder sets one.
- Suspension is `users.status = 'suspended'`. `users.status` has no transition table (OQ-44). It needs named `suspend` and `reinstate` functions, each writing an `audit_log` row with `actor_kind = 'operator'`.
- *New question, logged as OQ-52.* A billing-error refund of a duplicate charge would pause the offer under EC-23, though a valid paid listing remains.

## 6. Risks

| Risk | Note |
|---|---|
| Draft text read as final | Marker on every line; counsel review before launch |
| An appeal has no deadline or review time | Not set; the founder decides |

## 7. Not decided by this ruling

How long an appeal may take; the effect of suspension on live offers, in-flight deals and receipts; who hears an appeal when the operator is the founder; what counts as a "billing error" beyond the two examples; the time limit for reporting one.

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R16) as a draft | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| Counsel | Pending (O-21) | |
