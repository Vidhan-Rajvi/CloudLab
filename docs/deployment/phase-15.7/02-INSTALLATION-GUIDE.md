# CloudLab — Installation Guide

## 1. Purpose

This guide explains how to prepare the verified CloudLab development environment, obtain the source code, configure the required environment, start the services, and verify the installation on VMware Workstation running Ubuntu Server 24.04.4 LTS. A clean external-server installation and AWS production deployment have not been independently validated and remain outside the current deployment baseline.

## 2. Prerequisites

- Ubuntu Server 24.04 LTS
- Git
- Docker Engine and Docker Compose plugin
- Node.js and npm for frontend development
- SSH access for remote VM administration

See [01-SYSTEM-REQUIREMENTS.md](01-SYSTEM-REQUIREMENTS.md) for verified environment versions and hardware details.

## 3. Verify Required Software

```bash
lsb_release -ds
docker --version
docker compose version
git --version
node --version
npm --version
docker info
```

Confirm `docker info` completes without a permission error before continuing.

## 4. Obtain the CloudLab Repository

```bash
git clone https://github.com/Vidhan-Rajvi/CloudLab.git
cd CloudLab
ls -la
```

*(Note: Linux paths are case-sensitive; on the existing reference VM the working directory is `~/cloudlab`.)*

## 5. Select the Verified Release Branch

```bash
git fetch origin
git checkout Phase-15-Final-CloudLab-Product-Release
git pull --ff-only origin Phase-15-Final-CloudLab-Product-Release
git branch --show-current
git log -1 --oneline
```

## 6. Environment Configuration

Check for `.env` and verify Git ignores it (never commit `.env` or share secrets):

```bash
test -f .env && echo ".env exists" || echo ".env is missing"
git check-ignore -v .env
```

See [03-ENVIRONMENT-CONFIGURATION.md](03-ENVIRONMENT-CONFIGURATION.md) for required and optional variables.

## 7. Validate Docker Compose Configuration

```bash
docker compose config --quiet
docker compose config --services
```

The verified deployment runs seven services (`postgres`, `redis`, `backend`, `prometheus`, `worker`, `cadvisor`, `grafana`) and does not include a frontend container service.

## 8. Build and Start Infrastructure Services

```bash
docker compose up -d --build
docker compose ps
docker compose logs --tail=50 backend
docker compose logs --tail=30 postgres
docker compose logs --tail=30 redis
```

## 9. Verify Backend Health

```bash
curl -fsS http://127.0.0.1:8000/health/live && echo
curl -fsS http://127.0.0.1:8000/health/ready && echo
curl -fsS http://127.0.0.1:8000/db && echo
curl -fsS http://127.0.0.1:8000/redis && echo
```

## 10. Start the Frontend Development Server

In a separate terminal session, start Vite on port `5173` (which proxies `/api` to `http://127.0.0.1:8000`):

```bash
cd ~/cloudlab/frontend
npm install
npm run dev -- --host 0.0.0.0
```

Check the VM IP address with `hostname -I` when opening `http://<VM_IP>:5173` from your browser.

## 11. Verify Frontend Build, Tests & Lint

```bash
cd ~/cloudlab/frontend
npm test
npm run lint
npm run build
```

## 12. Access Application & Monitoring Interfaces

| Component | Local URL |
|---|---|
| Backend API | `http://127.0.0.1:8000` |
| Swagger UI | `http://127.0.0.1:8000/docs` |
| ReDoc | `http://127.0.0.1:8000/redoc` |
| OpenAPI JSON | `http://127.0.0.1:8000/openapi.json` |
| Prometheus | `http://127.0.0.1:9090` |
| Grafana | `http://127.0.0.1:3000` |

Because Prometheus and Grafana bind to `127.0.0.1`, use SSH port forwarding from your host machine:

```bash
ssh -L 3000:127.0.0.1:3000 -L 9090:127.0.0.1:9090 cloudlab@<VM_IP>
```

## 13. Data Protection & Scope Notes

- Never run `docker compose down -v` for routine shutdowns; it removes persistent named volumes (`postgres_data`, `redis_data`, `prometheus_data`, `grafana_data`).
- See [05-BACKUP-AND-RESTORE.md](05-BACKUP-AND-RESTORE.md) for safe database backups.
- AWS production deployment remains postponed.
