# CloudLab — Developer Guide

## 1. Repository layout

- `backend/`: FastAPI application (`app/`), pytest suite (`tests/`), `Dockerfile`, `requirements.txt`.
- `frontend/`: React 19 + Vite app (`src/`), Node test suite (`src/utils/*.test.js`), `package.json`.
- `docs/`: Technical documentation, observability reports, security controls, and CI/CD guides.
- `prometheus/` & `grafana/`: Monitoring configuration and provisioned dashboards.
- `scripts/`: Database backup/restore scripts (`scripts/db/`) and OpenAPI doc generator (`scripts/docs/`).
- `.github/workflows/`: `ci.yml`, `publish-images.yml`, `security.yml`.

## 2. Frontend workflow

```bash
cd ~/cloudlab/frontend
npm install
npm run dev -- --host 0.0.0.0
npm test
npm run lint
npm run build
```

## 3. Backend & Docker Compose workflow

```bash
cd ~/cloudlab
docker compose up -d
docker compose ps
docker compose exec -T backend pytest -q
docker compose logs --tail=100 backend worker
```

Never run `docker compose down -v` or delete named volumes (`postgres_data`, `redis_data`, `prometheus_data`, `grafana_data`).

## 4. Database backup & restore verification

```bash
./scripts/db/backup_postgres.sh
./scripts/db/verify_restore.sh ~/cloudlab-backups/your-backup.dump
```

## 5. Security & Git standards

- Keep `.env` untracked and never commit credentials or JWT secrets.
- Review [Security and Reliability](security/SECURITY-AND-RELIABILITY.md) and [CI/CD](devops/CI-CD.md) before modifying auth, access control, or workflows.
- AWS production deployment remains postponed.
