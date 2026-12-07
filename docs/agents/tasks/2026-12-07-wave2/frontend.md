# Frontend: invite page, money screens, pricing, accessibility

Read the README here first. **Run subagents**, one per slice, each in its own worktree. Decisions: rulings 1, 2, 4, 6, 12, 14, 15.

## Order of PRs
1. **#138 first, then #144** (ruling 15). After #138 merges, merge `main` into #144, resolve `docs/components.md` and pricing overlaps, rerun the suite, and report CI. Neither is closed.
2. **Flip the dark-ring pin:** QA confirms your change in `tests/a11y/pricing-invite-contrast.test.ts`; do not touch their other files.
3. **Reword** "Views are counted on your best deliverable only" without "best" (ruling 12), for example "Only your highest-viewed deliverable counts toward views." Run QA's banned-copy gate and paste the result.
4. **Invite page follow-ups:** wire the sign-in link endpoint when Backend 2 lands it (ruling 14), keeping the single closed message for every not-open answer. Founder-side invite screen: replace sample data with the real private link, delivery state and accepted deal id.
5. **Money screens against the real routes as Backend 1 lands them** (build against the contract first, in `docs/api/`): statement, mark-paid (the review step with "Marked paid: $X. Statement total: $Y." and the typed-back amount, ruling 2), acknowledge, dispute (`not_received|wrong_amount|other`, note ≤ 300, a visible "email hello@Brasspin.co" help line), receipt (private route and public `/r/[id]`, no receipt shown for silence, ruling 1). Every FES-001 §10.5 state: loading, empty, error, offline, permission, expired.
6. **Results and ingest UI:** results page on real data; founder-side "dropped events" count (ruling 3); pixel install instructions and install check.
7. **Accessibility with axe:** when Backend 2 merges `@axe-core/playwright`, write the axe run for every screen above at 390 and 1280 px, plus the keyboard tests. Install the repo's pinned Playwright browser or report NOT RUN with the reason; do not claim axe without a run.
8. **Lighthouse** on `/`, `/pricing`, the offer page and the invite page when a staging URL exists (Ops).
9. **#98** (public offer reads): rebase on `main`, QA confirms the noindex check for ended offers, then ready.
10. Keep `docs/components.md` and its test current in every PR.

Report per task as the README requires. "Responsive" means the widths you actually tested.
