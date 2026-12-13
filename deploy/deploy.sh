#!/usr/bin/env bash
# Deploy a release on the VPS. Run by GitHub Actions over SSH:
#   ./deploy.sh <image-tag> <api-image> <web-image>
# Backs up the database, pulls the new images, restarts, waits for the API to be
# healthy, and rolls back to the previous release if it isn't.
set -euo pipefail
cd "$(dirname "$0")"

TAG="${1:?usage: deploy.sh <tag> <api-image> <web-image>}"
API_IMAGE="${2:?api image}"
WEB_IMAGE="${3:?web image}"

[ -f .env ] || { echo "Missing /opt/aevanta/.env — see DEPLOYMENT.md" >&2; exit 1; }

compose() { docker compose -f docker-compose.prod.yml --env-file .env --env-file release.env "$@"; }

write_release() {
  printf 'API_IMAGE=%s\nWEB_IMAGE=%s\nIMAGE_TAG=%s\n' "$1" "$2" "$3" > release.env
}

wait_healthy() {
  local id status
  for _ in $(seq 1 60); do
    id="$(compose ps -q api)"
    status="$(docker inspect -f '{{.State.Health.Status}}' "$id" 2>/dev/null || echo starting)"
    [ "$status" = "healthy" ] && return 0
    [ "$status" = "unhealthy" ] && return 1
    sleep 3
  done
  return 1
}

PREVIOUS=""
[ -f release.env ] && PREVIOUS="$(cat release.env)"

# 1. Back up before migrations touch the database (skipped on the very first deploy).
if [ -n "$PREVIOUS" ] && [ -n "$(compose ps -q db 2>/dev/null)" ]; then
  echo "==> Backing up the database"
  ./backup.sh pre-deploy
fi

# 2. Pull and start the new release. The API applies migrations as it starts.
echo "==> Deploying $TAG"
write_release "$API_IMAGE" "$WEB_IMAGE" "$TAG"
# SKIP_PULL=1: the images were built on this server (server-build.sh), not pulled.
[ "${SKIP_PULL:-}" = 1 ] || compose pull api web

# 3. Start it and health-check, with automatic rollback. `up` itself fails when
#    the API never turns healthy (web waits on it), so it is part of the check.
echo "==> Starting $TAG and waiting for the API to report healthy"
if compose up -d --remove-orphans && wait_healthy; then
  echo "==> Release $TAG is live"
  echo "$(date -u +%FT%TZ) $TAG" >> releases.log
  # Keep a week of old images for manual rollbacks; drop the rest.
  docker image prune -af --filter "until=168h" >/dev/null || true
  exit 0
fi

echo "!! $TAG failed its health check. Recent API logs:" >&2
compose logs --tail=80 api >&2 || true
if [ -n "$PREVIOUS" ]; then
  echo "==> Rolling back to the previous release" >&2
  printf '%s\n' "$PREVIOUS" > release.env
  compose up -d --remove-orphans
  echo "   Note: if the failed release ran a migration, restore the pre-deploy backup in backups/ (see DEPLOYMENT.md)." >&2
fi
exit 1
