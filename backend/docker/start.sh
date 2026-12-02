#!/usr/bin/env bash
set -e

if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
  touch database/database.sqlite
fi

php artisan config:clear
php artisan migrate --force

if [ "${SEED_ON_BOOT:-true}" = "true" ]; then
  ORG_COUNT=$(php artisan tinker --execute="echo \App\Models\Organization::count();" 2>/dev/null | tr -dc '0-9' || echo "0")
  if [ "${ORG_COUNT:-0}" = "0" ]; then
    php artisan db:seed --force
  fi
fi

# Resilient background queue worker loop (auto-restarts if max-time is reached)
(
  while true; do
    php artisan queue:work --sleep=3 --tries=3 --max-time=3600 || true
    sleep 2
  done
) &

exec php artisan serve --host=0.0.0.0 --port="${PORT:-8000}"
