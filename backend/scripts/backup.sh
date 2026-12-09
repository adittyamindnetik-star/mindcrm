#!/usr/bin/env bash
set -euo pipefail
# Trusted operator only. PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSFILE,
# PGSSLMODE=verify-full and PGSSLROOTCERT should be securely configured.
# Backup contains private business data, including attachments. Never commit it.
if [[ $# -ne 1 ]]; then echo 'Usage: bash scripts/backup.sh /private/backup.dump' >&2; exit 2; fi
dest="$1"
if [[ -e "$dest" ]]; then echo 'Refusing to overwrite an existing backup' >&2; exit 2; fi
umask 077
tmp="$(mktemp "${dest}.partial.XXXXXXXX")"
trap 'rm -f -- "$tmp"' EXIT
pg_dump --format=custom --schema=mindcrm --file="$tmp"
pg_restore --list "$tmp" >/dev/null
mv -n -- "$tmp" "$dest"
[[ -s "$dest" ]] || exit 1
printf 'Backup created. Keep encrypted and access-controlled; verify restore on a separate database.\n'
