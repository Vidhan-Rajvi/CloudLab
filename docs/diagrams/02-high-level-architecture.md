# 02 — High-Level System Architecture

## Purpose

Shows the exact runtime containers, network port bindings, persistent volumes, and scrape targets defined in `docker-compose.yml` and `prometheus/prometheus.yml`.

## Diagram

```mermaid
flowchart TB
    Browser[Web Browser] -->|HTTP :5173| Vite[Vite + React 19 Frontend]
    Vite -->|/api HTTP :8000| Backend[cloudlab-backend FastAPI]

    Backend -->|SQLAlchemy :5432| Postgres[(cloudlab-postgres PostgreSQL 16)]
    Backend -->|Queue / Cache / Revocation :6379| Redis[(cloudlab-redis Redis 7)]
    Redis -->|Dequeue Jobs| Worker[cloudlab-worker Python Worker]
    Worker -->|Update Job Status & Logs| Postgres

    Prometheus[cloudlab-prometheus :9090] -->|Scrape /metrics :8000| Backend
    Prometheus -->|Scrape /metrics :9100| Worker
    Prometheus -->|Scrape :8080| cAdvisor[cloudlab-cadvisor]
    Prometheus -->|Self-Scrape :9090| Prometheus
    Grafana[cloudlab-grafana :3000] -->|PromQL Queries| Prometheus
```

## Component & Flow Summary

- **Application Tier:** Vite dev server proxies `/api` requests to `cloudlab-backend` (`0.0.0.0:8000`).
- **Data & Queue Tier:** `cloudlab-postgres` (`postgres_data`) stores relational records; `cloudlab-redis` (`redis_data`) stores queued jobs, rate-limit counters, and revoked JWT IDs.
- **Observability Tier:** `cloudlab-prometheus` (`127.0.0.1:9090`, `prometheus_data`) scrapes four targets (`prometheus`, `cloudlab-backend`, `cloudlab-worker`, `cloudlab-cadvisor`) every 15s for `cloudlab-grafana` (`127.0.0.1:3000`, `grafana_data`).
- **Source References:** `docker-compose.yml`, `prometheus/prometheus.yml`, `frontend/src/services/api.js`.
