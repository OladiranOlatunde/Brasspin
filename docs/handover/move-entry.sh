#!/usr/bin/env bash
# Moves the lines this branch added to docs/HANDOVER.md into docs/handover/<date>-<lane>-<slug>.md,
# then restores docs/HANDOVER.md to origin/main. Run after merging main. Needs: git, origin/main fetched.
set -euo pipefail
lane="${1:?usage: move-entry.sh <lane> <slug>}"
slug="${2:?usage: move-entry.sh <lane> <slug>}"
date="$(date +%Y-%m-%d)"
out="docs/handover/${date}-${lane}-${slug}.md"
[ -e "$out" ] && { echo "refusing to overwrite $out" >&2; exit 1; }
git fetch -q origin main
# Lines present in this branch's HANDOVER.md but not in main's, in order.
added="$(git diff --no-color --unified=0 origin/main -- docs/HANDOVER.md | sed -n 's/^+\([^+].*\|\)$/\1/p')"
if [ -z "$added" ]; then echo "no additions to docs/HANDOVER.md; nothing to move" >&2; exit 0; fi
printf '%s\n' "$added" > "$out"
git checkout origin/main -- docs/HANDOVER.md
echo "wrote $out ($(wc -l < "$out") lines); docs/HANDOVER.md restored to origin/main"
