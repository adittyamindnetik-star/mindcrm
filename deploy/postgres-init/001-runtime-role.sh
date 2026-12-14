#!/bin/sh
set -eu
: "${MINDCRM_RUNTIME_PASSWORD:?MINDCRM_RUNTIME_PASSWORD is required}"
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=ON_ERROR_STOP=1 --set=runtime_password="$MINDCRM_RUNTIME_PASSWORD" <<'SQL'
SELECT format(
  'CREATE ROLE mindcrm_runtime LOGIN PASSWORD %L NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE',
  :'runtime_password'
) \gexec
SQL
