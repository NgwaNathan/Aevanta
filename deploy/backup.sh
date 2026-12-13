#!/usr/bin/env bash
# Dump the production database to backups/, compressed.
#   ./backup.sh            nightly (cron) — keeps $BACKUP_KEEP_DAYS days (default 14)
#   ./backup.sh pre-deploy before each deploy (deploy.sh calls this)
# If RCLONE_REMOTE is set in .env (e.g. "b2:aevanta-backups"), each dump is also
# copied off the server with rclone. A backup kept only on the VPS is not enough.
set -euo pipefail
cd "$(dirname "$0")"

LABEL="${1:-nightly}"
# Read single settings from .env (not `source`: values like DEFAULT_FROM_EMAIL aren't shell-safe).
setting() { grep -E "^$1=" .env | tail -1 | cut -d= -f2- || true; }
KEEP_DAYS="$(setting BACKUP_KEEP_DAYS)"; KEEP_DAYS="${KEEP_DAYS:-14}"
RCLONE_REMOTE="$(setting RCLONE_REMOTE)"

mkdir -p backups
FILE="backups/aevanta-$(date -u +%Y%m%d-%H%M%S)-${LABEL}.sql.gz"

docker compose -f docker-compose.prod.yml --env-file .env --env-file release.env exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" --clean --if-exists "$POSTGRES_DB"' | gzip -9 > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"
echo "Saved $FILE ($(du -h "$FILE" | cut -f1))"

if [ -n "${RCLONE_REMOTE:-}" ]; then
  rclone copy "$FILE" "$RCLONE_REMOTE/" && echo "Copied to $RCLONE_REMOTE"
fi

# Prune old local dumps.
find backups -name 'aevanta-*.sql.gz' -mtime +"$KEEP_DAYS" -print -delete
