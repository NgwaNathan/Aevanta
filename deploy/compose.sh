#!/usr/bin/env bash
# `docker compose` for the production stack, with the right files and env loaded.
#   ./compose.sh ps
#   ./compose.sh logs -f api
#   ./compose.sh exec api python manage.py createsuperuser
# If .env sets PROXY_NETWORK, the stack sits behind a Caddy that already runs on
# this server (docker-compose.external-proxy.yml) instead of starting its own.
cd "$(dirname "$0")" || exit 1
files=(-f docker-compose.prod.yml)
if grep -qE '^PROXY_NETWORK=.+' .env 2>/dev/null; then
  files+=(-f docker-compose.external-proxy.yml)
fi
exec docker compose "${files[@]}" --env-file .env --env-file release.env "$@"
