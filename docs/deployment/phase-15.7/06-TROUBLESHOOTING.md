# CloudLab — Troubleshooting Guide

## 1. Docker Permission Denied

- **Symptom:** `permission denied while trying to connect to the Docker daemon socket`.
- **Diagnostic:** `groups` and `docker info`.
- **Safe Fix:** Add your user to the `docker` group (`sudo usermod -aG docker $USER`) and start a new login session.

## 2. Docker Compose Configuration Failure

- **Symptom:** `docker compose up -d` exits with YAML or interpolation errors.
- **Diagnostic:** `cd ~/cloudlab && docker compose config --quiet`.
- **Safe Fix:** Verify `.env` exists in `~/cloudlab` and defines all required keys listed in [03-ENVIRONMENT-CONFIGURATION.md](03-ENVIRONMENT-CONFIGURATION.md).

## 3. PostgreSQL Unhealthy or Connection Errors

- **Symptom:** `cloudlab-postgres` shows `unhealthy` or `/db` fails.
- **Diagnostic:** `docker compose logs --tail=50 postgres` and `docker compose exec -T postgres pg_isready -U cloudlab -d cloudlab_db`.
- **Safe Fix:** Restart PostgreSQL (`docker compose restart postgres`). Never run `docker compose down -v`.

## 4. Redis Connection Failure

- **Symptom:** `/redis` or `/health/ready` reports Redis disconnected.
- **Diagnostic:** `docker compose logs --tail=50 redis` and `docker compose exec -T redis redis-cli ping`.
- **Safe Fix:** Restart Redis (`docker compose restart redis`) and verify `PONG`.

## 5. Backend Health Endpoint Failure

- **Symptom:** `http://127.0.0.1:8000/health/ready` fails or container restarts.
- **Diagnostic:** `docker compose logs --tail=100 backend`.
- **Safe Fix:** Confirm `postgres` and `redis` are `healthy` first, then run `docker compose restart backend`.

## 6. Frontend Vite Server or `/api` Proxy Errors

- **Symptom:** Browser cannot load port `5173` or API calls return `502 Bad Gateway`.
- **Diagnostic:** Check `hostname -I`, confirm Vite is running with `--host 0.0.0.0`, and check `curl -fsS http://127.0.0.1:8000/health/live`.
- **Safe Fix:** Ensure the backend container is up on port `8000` before starting `npm run dev -- --host 0.0.0.0` in `~/cloudlab/frontend`.

## 7. Prometheus or Grafana Unavailable from Host Browser

- **Symptom:** `http://<VM_IP>:3000` or `:9090` refuses connection.
- **Cause:** Both services intentionally bind to `127.0.0.1` inside the VM.
- **Safe Fix:** Connect with SSH port forwarding (`ssh -L 3000:127.0.0.1:3000 -L 9090:127.0.0.1:9090 cloudlab@<VM_IP>`) and open `http://127.0.0.1:3000`.

## 8. Prometheus Target Down

- **Symptom:** `cloudlab-backend` or `cloudlab-cadvisor` target shows `DOWN` in Prometheus.
- **Diagnostic:** `docker compose ps` and `curl -fsS http://127.0.0.1:8000/metrics | head -10`.
- **Safe Fix:** Restart the affected container (`docker compose restart prometheus`) and inspect `prometheus/prometheus.yml`.

## 9. Insufficient VM Disk Space

- **Symptom:** Docker build or database write fails with `no space left on device`.
- **Diagnostic:** `df -h` and `docker system df`.
- **Safe Fix:** Remove only unused dangling build cache (`docker builder prune`) after verifying backups in `~/cloudlab-backups`. Never prune volumes (`--volumes`).

## 10. Git Branch Synchronization Issues

- **Symptom:** Local branch diverges or has unintended edits.
- **Diagnostic:** `git status -sb` and `git branch --show-current`.
- **Safe Fix:** Switch to `Phase-15-Final-CloudLab-Product-Release` and run `git pull --ff-only origin Phase-15-Final-CloudLab-Product-Release`.
