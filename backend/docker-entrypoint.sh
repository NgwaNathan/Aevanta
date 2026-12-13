#!/bin/sh
# Apply database migrations, then start the given command (gunicorn by default).
# Set RUN_MIGRATIONS=0 to skip (e.g. when several API containers start together).
set -e

if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
  python manage.py migrate --noinput
fi

exec "$@"
