# 01 — System Context Diagram

## Purpose

Illustrates the external actors interacting with CloudLab and the system boundary of the local Docker Compose and Vite development environment.

## Diagram

```mermaid
flowchart LR
    Student[Student / Learner] -->|Designs, validates, simulates architectures| CloudLab[CloudLab Platform]
    Creator[Architecture Creator] -->|Saves, shares, exports, manages deployments| CloudLab
    Viewer[Public Share Viewer] -->|Views read-only shared links /shared/token| CloudLab
    Operator[Platform Operator / Developer] -->|Monitors health, metrics, dashboards, backups| CloudLab

    subgraph Boundary[CloudLab Verified Runtime Boundary]
        CloudLab --> UI[React 19 + Vite Frontend]
        CloudLab --> API[FastAPI Backend + Background Worker]
        CloudLab --> Data[PostgreSQL 16 + Redis 7]
        CloudLab --> Obs[Prometheus + Grafana + cAdvisor]
    end
```

## Component & Flow Summary

- **Actors:** Learners, creators, read-only public share recipients, and operators.
- **System Boundary:** Runs locally via Vite (frontend) and Docker Compose (backend, worker, PostgreSQL, Redis, Prometheus, Grafana, cAdvisor). AWS production deployment remains postponed.
- **Source References:** `frontend/src/App.jsx`, `backend/app/main.py`, `docker-compose.yml`.
