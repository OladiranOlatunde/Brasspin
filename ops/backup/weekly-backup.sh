#!/usr/bin/env bash
# Weekly logical backup of the production database to a private Cloudflare R2 bucket (S3 API).
# Env: BACKUP_DATABASE_URL (a READ-ONLY role, not the app or migration login), R2_ENDPOINT
#      (https://<account>.r2.cloudflarestorage.com), R2_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
#      (an R2 token scoped to this one bucket). Needs pg_dump and the aws CLI.
# BACKUP_DRY_RUN=1 writes the dump to a local file and skips the upload (used to test the dump step).
set -euo pipefail
: "${BACKUP_DATABASE_URL:?BACKUP_DATABASE_URL is required}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
file="$(mktemp -t "brasspin-${stamp}-XXXXXX.dump")"
trap 'rm -f "$file"' EXIT
# Custom format (-Fc) so pg_restore can restore selectively. No owner or ACL, so it restores into any role.
pg_dump --format=custom --no-owner --no-privileges --file "$file" "$BACKUP_DATABASE_URL"
bytes="$(wc -c < "$file" | tr -d ' ')"
if [ "${BACKUP_DRY_RUN:-}" = "1" ]; then
  cp "$file" "./brasspin-${stamp}.dump"
  printf '{"event":"backup.dry_run","file":"brasspin-%s.dump","bytes":%s}\n' "$stamp" "$bytes"
  exit 0
fi
: "${R2_ENDPOINT:?R2_ENDPOINT is required}" "${R2_BUCKET:?R2_BUCKET is required}"
aws s3 cp "$file" "s3://${R2_BUCKET}/weekly/brasspin-${stamp}.dump" --endpoint-url "$R2_ENDPOINT" --only-show-errors
printf '{"event":"backup.uploaded","key":"weekly/brasspin-%s.dump","bytes":%s}\n' "$stamp" "$bytes"
