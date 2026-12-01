#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:-}"
if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "Usage: $0 /path/to/backup.dump" >&2
  exit 1
fi

TEMP_DB="cloudlab_restore_verify_$(date +%Y%m%d%H%M%S)_$$"

if [ "$TEMP_DB" = "cloudlab_db" ] || [ "$TEMP_DB" = "postgres" ]; then
  echo "Refusing to use protected database name: $TEMP_DB" >&2
  exit 1
fi

cleanup() {
  docker compose exec -T postgres sh -lc "psql -U \"\$POSTGRES_USER\" -d postgres -c \"DROP DATABASE IF EXISTS ${TEMP_DB};\"" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker compose exec -T postgres sh -lc "
  psql -U \"\$POSTGRES_USER\" -d postgres -c \"CREATE DATABASE ${TEMP_DB};\"
"

docker compose exec -T postgres sh -lc "pg_restore -U \"\$POSTGRES_USER\" -d ${TEMP_DB} --no-owner" < "$BACKUP_FILE"

docker compose exec -T postgres sh -lc "
  psql -U \"\$POSTGRES_USER\" -d ${TEMP_DB} -c \"
    SELECT
      (SELECT COUNT(*) FROM users) AS restored_users,
      (SELECT COUNT(*) FROM infrastructure_designs) AS restored_designs,
      (SELECT COUNT(*) FROM architecture_shares) AS restored_shares,
      (SELECT COUNT(*) FROM deployment_jobs) AS restored_deployment_jobs;
  \"
"
echo "Temporary database restore verification passed; cleaned up ${TEMP_DB}."
