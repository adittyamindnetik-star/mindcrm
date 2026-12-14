#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL for pg_dump}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
[[ "$RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]] || { echo "RETENTION_DAYS must be a positive integer" >&2; exit 2; }
command -v pg_dump >/dev/null || { echo "pg_dump is required" >&2; exit 2; }
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
tmp="$BACKUP_DIR/.mindcrm-$stamp.dump.tmp"
final="$BACKUP_DIR/mindcrm-$stamp.dump"
trap 'rm -f "$tmp"' EXIT
umask 077
pg_dump --format=custom --schema=mindcrm --no-owner --file="$tmp" "$DATABASE_URL"
pg_restore --list "$tmp" >/dev/null
mv "$tmp" "$final"
chmod 600 "$final"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'mindcrm-*.dump' -mtime "+$RETENTION_DAYS" -print -delete
echo "Backup created: $final"
echo "Copy and verify an encrypted offsite copy separately; local retention is not disaster recovery."
