#!/usr/bin/env bash
set -euo pipefail
# Fresh isolated database only. Trusted migration operator with TLS.
# Do not run against an existing mindcrm schema. First provision mindcrm_runtime.
cd "$(dirname "$0")/.."
server="$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT current_setting('server_version_num')::int")"
[[ "$server" -ge 150000 ]] || { echo 'PostgreSQL 15+ required' >&2; exit 2; }
present="$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_namespace WHERE nspname='mindcrm'")"
[[ "$present" == 0 ]] || { echo 'Existing mindcrm schema: refuse fresh install; use reviewed incremental migrations' >&2; exit 2; }
role="$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_roles WHERE rolname='mindcrm_runtime' AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole")"
[[ "$role" == 1 ]] || { echo 'Provision a least-privileged mindcrm_runtime role first' >&2; exit 2; }
for migration in db/[0-9][0-9][0-9]_*.sql; do
 printf 'Applying %s\n' "$migration"
 psql -X -v ON_ERROR_STOP=1 -f "$migration"
done
echo 'Migrations applied. Provision verified test members separately; do not run fixtures in a live database.'
