#!/usr/bin/env bash
set -euo pipefail
# Trusted operator only. PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSFILE,
# PGSSLMODE=verify-full and PGSSLROOTCERT should be securely configured.
# Backup contains private business data, including attachments. Never commit it.
if [[ $# -ne 1 ]]; then echo 'Usage: bash scripts/backup.sh /private/backup.dump' >&2; exit 2; fi
dest="$1"
if [[ -e "$dest" ]]; then echo 'Refusing to overwrite an existing backup' >&2; exit 2; fi
# A newer client can emit unsupported settings (e.g. transaction_timeout).
server_major="$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT current_setting('server_version_num')::int / 10000")"
dump_major="$(pg_dump --version | sed -E 's/.* ([0-9]+)\..*/\1/')"
restore_major="$(pg_restore --version | sed -E 's/.* ([0-9]+)\..*/\1/')"
if [[ "$server_major" != "$dump_major" || "$server_major" != "$restore_major" ]]; then
 echo "Use pg_dump and pg_restore major $server_major (source server major); found $dump_major/$restore_major" >&2
 exit 2
fi
umask 077
tmp="$(mktemp "${dest}.partial.XXXXXXXX")"
trap 'rm -f -- "$tmp"' EXIT
pg_dump --format=custom --schema=mindcrm --file="$tmp"
pg_restore --list "$tmp" >/dev/null
ln -- "$tmp" "$dest"
rm -- "$tmp"
[[ -s "$dest" ]] || exit 1
printf 'Backup created. Keep encrypted and access-controlled; verify restore on a separate database.\n'
