#!/bin/sh
set -eu

database="${ANALYTICS_DB_NAME:-sarv_analytics}"

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  -v database="$database" <<'SQL'
SELECT format('CREATE DATABASE %I', :'database')
WHERE NOT EXISTS (
    SELECT FROM pg_database WHERE datname = :'database'
)\gexec
SQL
