# Reword the invite views line without "best"

**Lane:** frontend · **Date:** 2026-12-08 · **Branch:** frontend/reword-views-line · **Base:** main

## What changed and why
Founder ruling 12 keeps "best" banned. `invite.terms.views.best` read "Views are counted on your best deliverable only." It now reads "Only your highest-viewed deliverable counts toward views." (still tagged unworded; Content to confirm).

## Files
`src/components/copy/invites.ts`, `src/components/invites/accept.render.test.tsx`.

## What I ran and saw
See the PR body for the exact commands and counts.

## Open issues and risks
- The sample statement screen still prints "Best deliverable reached 250,000 views" (`src/components/statements/statement-view.tsx`); the statement slice replaces that screen.
- The invite screen itself shows the line only when the offer has a views bonus.

## Decisions needed
None.

## Next steps
Content confirms the wording.
