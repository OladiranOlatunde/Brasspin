# Handover scheme: one file per entry (ADR-040)

**Lane:** architect · **Date:** 2026-12-07 · **Branch:** architect/handover-scheme · **Base:** main

## What changed and why
Proposed that handover entries become one file each, to end the recurring `docs/HANDOVER.md` merge conflicts (83 commits touched it). Added `docs/handover/README.md` (naming, template), `docs/handover/move-entry.sh`, and ADR-040 (proposed). Nothing existing was edited or deleted. #123 is to be closed.

## Files
`docs/handover/README.md`, `docs/handover/move-entry.sh`, `docs/adr/ADR-040-handover-one-file-per-entry.md`, this file.

## What I ran and saw
- Ran the script in a scratch worktree on `origin/backend/flags-guard`: it wrote a 113-line entry file and left `docs/HANDOVER.md` identical to `origin/main`. Ran it on `origin/gpt/seed`: it printed "nothing to move" (that branch adds nothing `main` lacks).
- `pnpm vitest run tests/invariants`: 77 passed. Nothing else run (docs and a shell script).
- Not tested: the script on Windows or with an unfetched `origin/main`.

## Open issues and risks
The rule text in `AGENTS.md`, `CLAUDE.md` and `docs/agents/ROLE_PROMPTS.md` is unchanged until the founder approves ADR-040 section 3. Until then agents will keep editing `docs/HANDOVER.md`.

## Decisions needed
Approve ADR-040 and the section 3 text changes, and close #123.

## Next steps
After approval: apply the text changes, put a frozen-archive header on `docs/HANDOVER.md`, and tell each lane to run `move-entry.sh` on its next merge of `main`.
