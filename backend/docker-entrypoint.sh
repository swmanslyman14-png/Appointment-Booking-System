#!/bin/sh
# Applies pending migrations and the (idempotent) seed, then starts the API.
set -e

echo "Applying database migrations..."
npx prisma migrate deploy

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "Seeding initial data..."
  npx prisma db seed
fi

exec "$@"
