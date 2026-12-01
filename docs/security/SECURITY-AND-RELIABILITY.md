# CloudLab Security, Reliability & Data Protection (Phase 14)

## Security Controls
- **JWT & Token Revocation:** Access tokens include unique `jti` claims, configurable `JWT_SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES`, and Redis-backed revocation on `/logout`.
- **Rate Limiting:** Redis sliding counters protect `/login`, `/users` registration, and protected endpoints against brute-force abuse.
- **Access Control:** Private `infrastructure_designs` enforce `owner_id` verification (`403 Forbidden` for unauthorized callers), while `/shared/{token}` preserves guest read-only access for active, unrevoked share links.
- **HTTP Headers & Validation:** Responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy`. Canvas payloads enforce node (`<= 250`) and edge (`<= 500`) bounds.

## Database Backup & Recovery (`cloudlab_db`)
- **Create verified backup:** `./scripts/db/backup_postgres.sh` (outputs custom-format `.dump` files into `~/cloudlab-backups`).
- **Verify restore safely:** `./scripts/db/verify_restore.sh ~/cloudlab-backups/<file>.dump` restores into an isolated temporary database (`cloudlab_restore_verify`) and drops it upon completion without touching `cloudlab_db`.

## Worker & Container Resilience
- `cloudlab-worker` handles `SIGTERM`/`SIGINT` cleanly and routes exhausted jobs (after `MAX_RETRIES=3`) to `cloudlab:jobs:dead_letter`.
- `docker-compose.yml` enforces container health checks across `postgres`, `redis`, and `backend` while preserving persistent volumes.
