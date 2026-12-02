# 03 — Data Flow Diagrams (Context & Level 1)

## Purpose

Illustrates how user inputs, architecture graphs, authentication tokens, job payloads, and telemetry flow across CloudLab processes.

## Context-Level DFD (Level 0)

```mermaid
flowchart LR
    User[Authenticated / Guest User] -->|Design JSON, Auth Credentials, Actions| System((0.0 CloudLab Platform))
    System -->|Validation, Simulation, AI Analysis, Job Logs| User
    Public[Public Viewer] -->|Share Token| System
    System -->|Read-Only Design JSON| Public
    Admin[Operator] -->|Backup / Monitoring Queries| System
    System -->|Metrics, Dashboards, Dump Archives| Admin
```

## Detailed DFD (Level 1)

```mermaid
flowchart TB
    User[User] -->|1. Credentials| P1((1.0 Auth & Access))
    P1 <-->|Verify User| D1[(users)]
    P1 <-->|Rate Limit & Revoked JTI| D2[(Redis Store)]

    User -->|2. Nodes & Edges| P2((2.0 Designer, Validation & Sim/AI))
    P2 <-->|Read/Write Designs| D3[(infrastructure_designs)]

    User -->|3. Share Request| P3((3.0 Architecture Sharing))
    P3 <-->|Store Token Hash| D4[(architecture_shares)]

    User -->|4. Deployment Request| P4((4.0 Deployment & Job Engine))
    P4 <-->|Create/Approve Job| D5[(deployment_jobs)]
    P4 -->|Enqueue Job ID| D2
    D2 -->|Consume Job| P5((5.0 Background Worker))
    P5 -->|Persist Logs & Status| D5
```

## Component & Flow Summary

- **Process 1.0:** Authenticates credentials against `users`, enforces sliding-window rate limits in Redis, and stores revoked JWT `jti` entries on `/logout`.
- **Process 2.0:** Executes client-side validation (`validationEngine.js`), simulation (`simulations.py`), AI analysis (`analysis.py`), and design CRUD (`designs.py`).
- **Process 3.0–5.0:** Manages SHA-256 hashed share tokens (`shares.py`) and asynchronous deployment/job execution (`deployments.py`, `jobs.py`, `worker.py`).
- **Source References:** `backend/app/routers/*.py`, `frontend/src/services/api.js`.
