#!/usr/bin/env bash
set -e

if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
  touch database/database.sqlite
fi

php artisan config:clear
php artisan migrate --force

if [ "${SEED_ON_BOOT:-true}" = "true" ]; then
  USER_COUNT=$(php artisan tinker --execute="echo \App\Models\User::count();" 2>/dev/null | tr -dc '0-9' || echo "0")
  if [ "${USER_COUNT:-0}" = "0" ]; then
    php artisan db:seed --force
  fi
fi

# Run queue worker in background so campaigns & queued emails work on single-container free tiers
php artisan queue:work --sleep=3 --tries=3 --max-time=3600 &

exec php artisan serve --host=0.0.0.0 --port="${PORT:-8000}"
