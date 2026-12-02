# 07 — Monitoring & Observability Architecture

## Purpose

Shows how logs, health probes, application metrics, worker metrics, and container metrics are collected and visualized.

## Diagram

```mermaid
flowchart LR
    subgraph Backend[cloudlab-backend :8000]
        ReqLog[RequestLoggingMiddleware + X-Request-ID]
        Probes[/health/live & /health/ready]
        AppMetrics[/metrics Prometheus Instrumentator]
    end

    subgraph Worker[cloudlab-worker :9100]
        JobMetrics[jobs/metrics.py HTTP Metrics Server]
    end

    subgraph Host[Docker Host]
        cAdv[cloudlab-cadvisor :8080]
    end

    Prom[cloudlab-prometheus 127.0.0.1:9090] -->|15s Scrape| AppMetrics
    Prom -->|15s Scrape| JobMetrics
    Prom -->|15s Scrape| cAdv
    Graf[cloudlab-grafana 127.0.0.1:3000] --> Prom

    Graf --> D1[Application Performance Dashboard]
    Graf --> D2[Worker Monitoring Dashboard]
    Graf --> D3[Docker Infrastructure Dashboard]
```

## Component & Flow Summary

- **Logging & Probes:** Every HTTP request receives an `X-Request-ID` header and structured JSON log entry; `/health/ready` verifies live PostgreSQL and Redis latency.
- **Dashboards:** Three provisioned JSON dashboards in `grafana/dashboards/` visualize API latency/errors, background worker queue throughput, and container CPU/memory.
- **Source References:** `prometheus/prometheus.yml`, `grafana/dashboards/*.json`, `backend/app/utils/performance_metrics.py`, `backend/app/jobs/metrics.py`.
