#!/usr/bin/env bash
# Calls the scheduled tick (PRD 10.11) and prints ONE JSON log line, so the host's cron log is the proof it ran.
# Env: APP_ORIGIN (https origin, no trailing slash), CRON_SECRET (same value the app has; at least 32 characters).
# Exit 0 only if the app answered HTTP 200. The app returns 200 even when a step failed: the body says which.
set -uo pipefail
: "${APP_ORIGIN:?APP_ORIGIN is required}"
: "${CRON_SECRET:?CRON_SECRET is required}"
started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
body="$(mktemp)"
trap 'rm -f "$body"' EXIT
# The secret goes in a header only; it is never printed. --max-time 65: the tick has a 55 s budget (maxDuration 60).
code="$(curl -sS -o "$body" -w '%{http_code}' --max-time 65 -X POST \
  -H "authorization: Bearer ${CRON_SECRET}" "${APP_ORIGIN}/api/cron/tick")" || code="000"
# Keep at most 500 bytes of the body (the step report), on one line, with no newline or quote that breaks the JSON.
report="$(head -c 500 "$body" | tr -d '\n\r' | sed 's/\\/\\\\/g; s/"/\\"/g')"
printf '{"event":"cron.tick_call","started":"%s","http_status":%s,"report":"%s"}\n' "$started" "$code" "$report"
[ "$code" = "200" ]
