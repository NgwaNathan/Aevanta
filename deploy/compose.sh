#!/usr/bin/env bash
# `docker compose` for the production stack, with the right files and env loaded.
#   ./compose.sh ps
#   ./compose.sh logs -f api
#   ./compose.sh exec api python manage.py createsuperuser
cd "$(dirname "$0")" || exit 1
exec docker compose -f docker-compose.prod.yml --env-file .env --env-file release.env "$@"
