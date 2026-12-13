#!/usr/bin/env bash
# Build and deploy straight from a git clone on the VPS — no GitHub Actions needed.
# Use it for the first launch, or any time CI/CD isn't set up yet.
#
#   cd /opt/aevanta/repo && git pull && ./deploy/server-build.sh
#
# Builds the API and website images from the checked-out commit, copies the
# deploy files into /opt/aevanta, then runs deploy.sh (backup → start →
# health check → automatic rollback), exactly like a CI deploy.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="${APP_DIR:-/opt/aevanta}"

[ -f "$APP_DIR/.env" ] || { echo "Missing $APP_DIR/.env — copy deploy/.env.production.example there and fill it in." >&2; exit 1; }

DOMAIN="$(grep -E '^DOMAIN=' "$APP_DIR/.env" | tail -1 | cut -d= -f2-)"
[ -n "$DOMAIN" ] || { echo "Set DOMAIN in $APP_DIR/.env" >&2; exit 1; }
SITE_URL="https://$DOMAIN"
setting() { grep -E "^$1=" "$APP_DIR/.env" | tail -1 | cut -d= -f2- || true; }

cd "$REPO_DIR"
TAG="$(git rev-parse --short=12 HEAD)"
[ -z "$(git status --porcelain)" ] || TAG="$TAG-dirty"

echo "==> Building API image ($TAG)"
docker build -t "aevanta-api:$TAG" backend

echo "==> Building website image for $SITE_URL ($TAG)"
docker build -t "aevanta-web:$TAG" \
  --build-arg NEXT_PUBLIC_API_BASE_URL="$SITE_URL/api/public" \
  --build-arg NEXT_PUBLIC_SITE_URL="$SITE_URL" \
  --build-arg NEXT_PUBLIC_MAP_TILE_URL="$(setting NEXT_PUBLIC_MAP_TILE_URL)" \
  --build-arg NEXT_PUBLIC_MAP_TILE_ATTRIBUTION="$(setting NEXT_PUBLIC_MAP_TILE_ATTRIBUTION)" \
  frontend

echo "==> Copying deploy files to $APP_DIR"
cp deploy/docker-compose.prod.yml deploy/Caddyfile deploy/deploy.sh deploy/backup.sh deploy/compose.sh deploy/docker-compose.external-proxy.yml "$APP_DIR/"
chmod +x "$APP_DIR"/*.sh

SKIP_PULL=1 "$APP_DIR/deploy.sh" "$TAG" aevanta-api aevanta-web
