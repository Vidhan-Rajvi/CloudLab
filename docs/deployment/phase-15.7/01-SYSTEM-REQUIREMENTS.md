# CloudLab — System Requirements

## 1. Purpose

This document describes the system requirements and software prerequisites for installing and running CloudLab. The currently verified deployment environment uses VMware Workstation with Ubuntu Server 24.04 LTS. AWS production deployment remains postponed and is not covered by this installation baseline.

## 2. Verified Development Environment

| Component | Verified Version / Configuration |
|---|---|
| Operating System | Ubuntu Server 24.04.4 LTS |
| Docker Engine | 29.7.0 |
| Docker Compose | v5.3.1 |
| Git | 2.43.0 |
| Node.js | v26.13.1 |
| npm | 11.20.0 |
| Backend Python | 3.12.16 |
| Backend Framework | FastAPI |
| Frontend Framework | React 19, Vite, React Flow (`@xyflow/react`) |
| Database | PostgreSQL 16 |
| Cache & Job Queue | Redis 7 (`redis:7-alpine`) |
| Monitoring | Prometheus 3.5.0, Grafana 12.2.1, cAdvisor 0.61.1 |

*Note: These are observed environment versions from the Phase 15.7 audit, not a claim of minimum supported versions across all platforms.*

## 3. Virtual Machine & Hardware Baseline

- **Tested Hypervisor & Guest:** VMware Workstation running Ubuntu Server 24.04.4 LTS (4 vCPUs, 5.7 GiB RAM, 23 GB available disk recorded in Phase 15.5).
- **Reference:** See `../../performance/PHASE-15.5-PERFORMANCE-RELIABILITY-REPORT.md` for full baseline metrics.

## 4. Required Host Software

- Ubuntu Server 24.04 LTS
- Git (`2.43.0`)
- Docker Engine (`29.7.0`) and Docker Compose plugin (`v5.3.1`)
- Node.js (`v26.13.1`) and npm (`11.20.0`) observed on the Ubuntu host for frontend development and production builds (while `frontend/Dockerfile` uses `node:22-alpine` for its containerized build stage)
- OpenSSH server/client for remote VM administration

Python `3.12.16` and all backend packages are installed inside the `cloudlab-backend` container image. `frontend/Dockerfile` uses `node:22-alpine` for building and `nginx:1.27-alpine` for static asset serving.

## 5. Network & Application Ports

| Service | Port | Current Binding |
|---|---|---|
| Backend API (`cloudlab-backend`) | `8000` | `0.0.0.0:8000` (all interfaces) |
| PostgreSQL (`cloudlab-postgres`) | `5432` | `0.0.0.0:5432` (all interfaces) |
| Redis (`cloudlab-redis`) | `6379` | `0.0.0.0:6379` (all interfaces) |
| Prometheus (`cloudlab-prometheus`) | `9090` | `127.0.0.1:9090` (localhost only) |
| Grafana (`cloudlab-grafana`) | `3000` | `127.0.0.1:3000` (localhost only) |
| cAdvisor (`cloudlab-cadvisor`) | `8080` | Internal container network only |
| Vite Dev Server (`frontend`) | `5173` | `0.0.0.0:5173` (started separately from Compose) |

The current `docker-compose.yml` defines seven backend/infrastructure services and does not include a frontend container service. Verify active port bindings with `docker compose ps`.

## 6. Persistent Storage Volumes

Docker Compose provisions four persistent named volumes:

- `postgres_data` — PostgreSQL 16 database files
- `redis_data` — Redis 7 persistence data
- `prometheus_data` — Prometheus TSDB metrics (`15d` retention configured)
- `grafana_data` — Grafana dashboards, users, and settings

## 7. Repository Structure

- **Repository:** `https://github.com/Vidhan-Rajvi/CloudLab.git`
- `backend/` — FastAPI application, tests, and `Dockerfile`
- `frontend/` — React 19 + Vite application, `nginx.conf`, and `Dockerfile`
- `postgres/`, `redis/`, `prometheus/`, `nginx/` — Infrastructure configurations
- `scripts/` — Backup/restore (`scripts/db/`), OpenAPI generation (`scripts/docs/`), and benchmarks (`scripts/performance/`)
- `docs/` — Architecture, security, observability, performance, and deployment documentation

## 8. Security Requirements

- Never commit `.env` files, database passwords, or JWT secrets.
- Set `CLOUDLAB_ENV=production` and a strong `JWT_SECRET_KEY` (`>= 32` characters) in production.
- Restrict `CLOUDLAB_CORS_ORIGINS` and firewall access to database/Redis ports (`5432`, `6379`) on untrusted networks.
- Preserve persistent Docker volumes during routine shutdowns (never run `docker compose down -v`).

## 9. Verification Commands

```bash
lsb_release -ds && docker --version && docker compose version && git --version && node --version && npm --version
cd ~/cloudlab && docker compose exec -T backend python --version && docker compose config --services
```

## 10. Scope Limitation

This document reflects the verified local VMware Ubuntu Server 24.04.4 LTS deployment. Installation on a clean external server and AWS production deployment have not been executed and remain outside the current scope.
