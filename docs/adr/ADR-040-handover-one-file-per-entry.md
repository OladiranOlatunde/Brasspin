# ADR-040: Handover entries are one file each

| | |
|---|---|
| **Status** | **Proposed.** The directory and the helper script in this PR change nothing for anyone. The text changes to `AGENTS.md`, `CLAUDE.md` and `docs/agents/ROLE_PROMPTS.md` need the founder's approval (`CLAUDE.md` §4) and are listed in section 3. |
| **Date** | 7 December 2026 |
| **Author** | Principal Software Architect |
| **Replaces** | PR #123 ("consolidate every entry into one file"), which should be closed |

## 1. Context

*Verified.* `docs/HANDOVER.md` is one file that every lane appends to. On `main`, 83 commits touched it. Nearly every "merge `main` into this branch" in the last week needed a hand-resolved conflict in this file, across the Backend, Frontend, QA and Ops branches. PR #123 collects 28 branch entries into the same file. That keeps the cause and makes the next merge worse, because every open branch then conflicts with it.

*Cause.* Two branches that each add text at the end of the same file always conflict. This is not a discipline problem. It is how the file is built.

## 2. Decision (proposed)

1. New entries go in `docs/handover/YYYY-MM-DD-<lane>-<slug>.md`, one file per PR (naming and template in `docs/handover/README.md`).
2. `docs/HANDOVER.md` becomes a frozen archive of everything written before the freeze. Nobody edits it after the freeze. A short header says so and points to `docs/handover/`.
3. Open branches move their pending entry with `bash docs/handover/move-entry.sh <lane> <slug>` the next time they merge `main`. The script copies the lines the branch added into a new file and restores `docs/HANDOVER.md` to `main`'s version. It was run against `backend/flags-guard` in a scratch worktree: it wrote a 113-line entry and left `docs/HANDOVER.md` identical to `main`.
4. Close #123.
5. Readers use `ls docs/handover | tail` for "the latest entry" instead of the last section of one file.

## 3. Text changes that need approval

| File | Now | Proposed |
|---|---|---|
| `AGENTS.md` §13 | "... `docs/HANDOVER.md` (what changed, why, files, tests run and results, open issues, risks, decisions needed, exact next steps)." | "... `docs/handover/` (one file per PR: what changed, why, files, tests run and results, open issues, risks, decisions needed, exact next steps; `docs/HANDOVER.md` is a frozen archive)." |
| `CLAUDE.md` §2 item 3 | "the last entry in `docs/HANDOVER.md`" | "the latest file in `docs/handover/`" |
| `CLAUDE.md` §7 | "Finish meaningful work with an entry in `docs/HANDOVER.md`" | "Finish meaningful work with a file in `docs/handover/` (template in its README)" |
| `docs/agents/ROLE_PROMPTS.md` lines 14, 33, 52, 173 | mention `HANDOVER.md` | mention `docs/handover/` |

## 4. Alternatives

| Option | Why not |
|---|---|
| Keep one file, merge #123 | Moves the conflict, does not remove it |
| A merge driver (`.gitattributes` `merge=union`) for `HANDOVER.md` | Hosting platforms do not run custom merge drivers on pull-request merges, so the web merge button would still conflict |
| Stop writing handovers | Loses the record the founder asked for |
| Put entries in PR descriptions only | Not in the repository, not searchable with the code |

## 5. Consequences and risks

- Slightly more files. One per PR is about 100 over the next months.
- Tooling that reads "the last entry" must change. I found none in `src` or `tests` (searched `HANDOVER` outside docs).
- Agents who keep editing `docs/HANDOVER.md` out of habit will still conflict with each other until the rule text changes. Approval of section 3 is what ends it.
- The 25 existing entries stay in the archive. Nothing is deleted.

## 6. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Pending | |
| Principal Software Architect | Proposed | 7 Dec 2026 |
