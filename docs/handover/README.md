# Handover entries

One file per entry. **Do not edit `docs/HANDOVER.md`** (it is a frozen archive once ADR-040 is approved). This directory is where new entries go.

## Why

`docs/HANDOVER.md` was one file that every branch appended to. Two branches that each add an entry at the end of the same file always conflict. 83 commits on `main` touched it, and almost every merge of `main` into a branch needed a hand-resolved `HANDOVER.md` conflict. With one file per entry there is nothing to conflict on.

## Naming

`docs/handover/YYYY-MM-DD-<lane>-<slug>.md`, for example `2026-12-08-backend-b9-statements.md`.

- `<lane>`: `architect`, `backend`, `frontend`, `qa`, `ops`, `content`, `design`.
- `<slug>`: the branch name or PR topic, lowercase, hyphens, no more than 40 characters.
- One entry per PR. Update the same file when the PR changes; never edit another PR's file.
- Two entries with the same name are impossible if each uses its own branch slug.

## Template

```markdown
# <Title> (PR #<n>)

**Lane:** <lane> · **Date:** YYYY-MM-DD · **Branch:** <branch> · **Base:** <base>

## What changed and why
## Files
## What I ran and saw
(commands and results as observed; say what was not run)
## Open issues and risks
## Decisions needed
## Next steps
```

Status words follow `AGENTS.md` §14. Do not paste secrets or personal data.

## Moving an existing entry

If your branch already added text to `docs/HANDOVER.md`, run once from the repository root after merging `main`:

```bash
bash docs/handover/move-entry.sh <lane> <slug>
```

It copies the lines your branch added to `docs/HANDOVER.md` into a new file here and restores `docs/HANDOVER.md` to `main`'s version. Read the new file, commit both changes.
