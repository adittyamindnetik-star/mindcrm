#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to a migration-owner connection}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DB_DIR="$ROOT/backend/db"
DRY_RUN="${DRY_RUN:-false}"

command -v psql >/dev/null || { echo "psql is required" >&2; exit 2; }
if [[ ! -d "$DB_DIR" ]]; then echo "Migration directory missing: $DB_DIR" >&2; exit 2; fi

schema_exists="$(psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -Atqc "SELECT to_regnamespace('mindcrm') IS NOT NULL")"
if [[ "$schema_exists" == "t" ]]; then
  echo "Refusing: mindcrm schema already exists. This runner is fresh-database only." >&2
  exit 3
fi
runtime_role="$(psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -Atqc "SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='mindcrm_runtime')")"
if [[ "$runtime_role" != "t" ]]; then
  echo "Refusing: pre-create least-privilege role mindcrm_runtime before migrations." >&2
  exit 3
fi

mapfile -t files < <(find "$DB_DIR" -maxdepth 1 -type f -regextype posix-extended -regex '.*/[0-9]{3}_[^/]+\.sql' -printf '%f\n' | sort)
if (( ${#files[@]} == 0 )); then echo "No migrations found" >&2; exit 2; fi
approved=()
for file in "${files[@]}"; do
  version="${file%%_*}"
  if [[ "$version" == "036" ]]; then
    echo "Skipping draft migration $file; Muse review is required before application." >&2
    continue
  fi
  if (( 10#$version > 36 )); then
    echo "Refusing unreviewed migration $file; this pack is intentionally pinned to 001–035." >&2
    exit 4
  fi
  approved+=("$file")
done
files=("${approved[@]}")
if (( ${#files[@]} == 0 )); then echo "No approved migrations found" >&2; exit 2; fi
printf 'Fresh migration plan (001–035 only; draft 036 skipped):\n'
printf '  %s\n' "${files[@]}"
if [[ "$DRY_RUN" == "true" ]]; then echo "Dry-run complete; no SQL applied."; exit 0; fi
read -r -p 'Type APPLY-FRESH to apply to this empty database: ' confirm
[[ "$confirm" == "APPLY-FRESH" ]] || { echo "Cancelled"; exit 5; }
for file in "${files[@]}"; do
  echo "Applying $file"
  psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$DB_DIR/$file"
done
echo "Fresh migration run complete. Verify schema, RLS, and application health before use."
