# CloudLab — Environment Configuration

## 1. Purpose

This document lists all environment variables used by Docker Compose, the FastAPI backend, and the React + Vite frontend, along with secret-handling rules and development vs. production requirements.

## 2. Secret Handling Rules

- Never commit `.env` to Git (`.gitignore` excludes `.env`).
- Never share real database passwords, Grafana passwords, API keys, or JWT signing secrets.
- Store local secrets in `~/cloudlab/.env` with restrictive file permissions (`chmod 600 .env`).

## 3. Environment Variables Reference

| Variable | Component | Present in Current `.env` | Default / Observed Behavior | Production Requirement |
|---|---|---|---|---|
| `POSTGRES_DB` | PostgreSQL / Compose | Yes | `cloudlab_db` | Required |
| `POSTGRES_USER` | PostgreSQL / Compose | Yes | `cloudlab` | Required |
| `POSTGRES_PASSWORD` | PostgreSQL / Compose | Yes | Local password in `.env` | Required strong password |
| `DATABASE_URL` | Backend (`backend/config/session.py`) | Yes | `postgresql://<user>:<pass>@cloudlab-postgres:5432/cloudlab_db` | Required |
| `GRAFANA_ADMIN_USER` | Grafana / Compose | Yes | Admin username in `.env` | Required |
| `GRAFANA_ADMIN_PASSWORD` | Grafana / Compose | Yes | Admin password in `.env` | Required strong password |
| `CLOUDLAB_ENV` / `ENVIRONMENT` | Backend (`backend/app/security/jwt.py`) | Optional (defaults to `development`) | `development` | Must be `production` in production |
| `JWT_SECRET_KEY` | Backend (`backend/app/security/jwt.py`) | Optional in dev | Uses `DEFAULT_DEV_SECRET` in dev | Required `>= 32` chars, non-default |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Backend (`backend/app/security/jwt.py`) | Optional | `30` | Configurable (`30` default) |
| `CLOUDLAB_CORS_ORIGINS` | Backend (`backend/app/main.py`) | Optional | `*` (wildcard in dev) | Explicit comma-separated frontend origins |
| `CLOUDLAB_AI_PROVIDER` | Backend (`backend/app/analysis/ai_service.py`) | Optional | `deterministic` | Optional (`deterministic` or external provider) |
| `CLOUDLAB_AI_API_KEY` | Backend (`backend/app/analysis/ai_service.py`) | Optional | Empty string | Required only when using external AI provider |
| `CLOUDLAB_AI_MODEL` | Backend (`backend/app/analysis/ai_service.py`) | Optional | `gpt-4o-mini` | Optional |
| `CLOUDLAB_AI_BASE_URL` | Backend (`backend/app/analysis/ai_service.py`) | Optional | `https://api.openai.com/v1` | Optional |
| `CLOUDLAB_AI_TIMEOUT_SEC` | Backend (`backend/app/analysis/ai_service.py`) | Optional | `8.0` | Optional |
| `VITE_API_BASE_URL` | Frontend (`frontend/src/services/api.js`) | Optional | `/api` (proxied by Vite/Nginx) | `/api` or explicit API URL |

## 4. Redis Connection Configuration

`backend/config/redis.py` connects directly to `host="cloudlab-redis"` on port `6379` over the internal Docker Compose network.

## 5. Placeholder `.env` Template

```env
POSTGRES_DB=cloudlab_db
POSTGRES_USER=cloudlab
POSTGRES_PASSWORD=CHANGE_ME_STRONG_DB_PASSWORD
DATABASE_URL=postgresql://cloudlab:CHANGE_ME_STRONG_DB_PASSWORD@cloudlab-postgres:5432/cloudlab_db

GRAFANA_ADMIN_USER=admin
GRAFANA_ADMIN_PASSWORD=CHANGE_ME_STRONG_GRAFANA_PASSWORD

CLOUDLAB_ENV=development
JWT_SECRET_KEY=CHANGE_ME_AT_LEAST_32_CHARACTERS_LONG_SECRET_KEY
ACCESS_TOKEN_EXPIRE_MINUTES=30
CLOUDLAB_CORS_ORIGINS=*
```

## 6. Network Exposure Advisory

In the local development `docker-compose.yml`, PostgreSQL (`5432`), Redis (`6379`), and Backend (`8000`) bind to `0.0.0.0`, while Prometheus (`9090`) and Grafana (`3000`) bind to `127.0.0.1`. Restrict firewall rules on untrusted networks so database and cache ports are never publicly reachable.
