# CloudLab — Deployment & Operations Guide

## 1. Purpose

This guide covers routine startup, shutdown, health verification, log inspection, and monitoring access for the CloudLab platform on Ubuntu Server 24.04.4 LTS.

## 2. Routine Docker Compose Lifecycle

```bash
cd ~/cloudlab

# Start all 7 services in background
docker compose up -d

# Check container status and health checks
docker compose ps

# Restart services without deleting data
docker compose restart

# Stop containers safely (preserves named volumes)
docker compose stop
```

**Important:** Never run `docker compose down -v` during routine maintenance—the `-v` flag deletes named volumes (`postgres_data`, `redis_data`, `prometheus_data`, `grafana_data`).

## 3. Health Verification Commands

```bash
curl -fsS [http://127.0.0.1:8000/health/live](http://127.0.0.1:8000/health/live) && echo
curl -fsS [http://127.0.0.1:8000/health/ready](http://127.0.0.1:8000/health/ready) && echo
curl -fsS [http://127.0.0.1:8000/db](http://127.0.0.1:8000/db) && echo
curl -fsS [http://127.0.0.1:8000/redis](http://127.0.0.1:8000/redis) && echo
docker compose exec -T postgres pg_isready -U cloudlab -d cloudlab_db
docker compose exec -T redis redis-cli ping
```

## 4. Logs & Resource Inspection

```bash
docker compose logs --tail=100
docker compose logs --tail=100 backend
docker compose logs --tail=100 worker
docker stats --no-stream
docker compose config --quiet
```

## 5. Frontend Development Server & Monitoring Access

- **Frontend Dev Server (separate terminal):** `cd ~/cloudlab/frontend && npm run dev -- --host 0.0.0.0` (served on port `5173`).
- **Prometheus & Grafana SSH Tunnel:** Because Prometheus (`9090`) and Grafana (`3000`) bind to `127.0.0.1`, forward ports from your workstation:

```bash
ssh -L 3000:127.0.0.1:3000 -L 9090:127.0.0.1:9090 cloudlab@<VM_IP>
```
