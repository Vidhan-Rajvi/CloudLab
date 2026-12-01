#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-$HOME/cloudlab-backups}"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
umask 077

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="$BACKUP_DIR/cloudlab_db_${TIMESTAMP}.dump"

docker compose exec -T postgres sh -lc 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$OUT_FILE"
docker compose exec -T postgres sh -lc 'pg_restore --list' < "$OUT_FILE" >/dev/null

echo "Verified backup created: $OUT_FILE ($(du -h "$OUT_FILE" | cut -f1))"
