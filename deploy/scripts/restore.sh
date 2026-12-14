#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL for pg_restore}"
: "${MINDCRM_RESTORE_CONFIRM:?Set MINDCRM_RESTORE_CONFIRM=RESTORE-TO-EMPTY-DB after review}"
[[ "$MINDCRM_RESTORE_CONFIRM" == "RESTORE-TO-EMPTY-DB" ]] || { echo "Restore confirmation mismatch" >&2; exit 3; }
backup="${1:-}"
[[ -n "$backup" && -f "$backup" ]] || { echo "Usage: MINDCRM_RESTORE_CONFIRM=RESTORE-TO-EMPTY-DB $0 backup.dump" >&2; exit 2; }
command -v pg_restore >/dev/null || { echo "pg_restore is required" >&2; exit 2; }
schema_exists="$(psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -Atqc "SELECT to_regnamespace('mindcrm') IS NOT NULL")"
[[ "$schema_exists" == "f" ]] || { echo "Refusing: target already has mindcrm schema; restore only into an empty isolated database." >&2; exit 4; }
pg_restore --list "$backup" >/dev/null
read -r -p 'Type RESTORE-EMPTY to load this backup into the empty target: ' confirm
[[ "$confirm" == "RESTORE-EMPTY" ]] || { echo "Cancelled"; exit 5; }
pg_restore --exit-on-error --no-owner --dbname="$DATABASE_URL" "$backup"
echo "Restore complete. Validate counts, permissions, RLS and application health before routing traffic."
