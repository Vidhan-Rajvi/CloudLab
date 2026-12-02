# CloudLab — Technical Architecture

## 1. Architecture summary

CloudLab follows a modular frontend/backend architecture. The React frontend communicates over HTTP with the FastAPI backend, which persists state in PostgreSQL and coordinates background jobs through Redis and a dedicated Python worker. Prometheus scrapes metrics from the backend, worker, and cAdvisor for Grafana visualization.

## 2. High-level architecture

```mermaid
flowchart TB
    U[User] --> FE[React and Vite Frontend]
    FE --> API[FastAPI Backend]

    API --> DB[(PostgreSQL)]
    API --> R[(Redis)]
    R --> W[Background Worker]
    W --> R
    W --> DB

    API --> MET[Backend Metrics]
    W --> WM[Worker Metrics]
    CAD[cAdvisor] --> CM[Container Metrics]

    MET --> P[Prometheus]
    WM --> P
    CM --> P
    P --> G[Grafana]
```

## 3. Frontend architecture (`frontend/src`)

- `pages/`: `InfrastructureDesigner.jsx`, `PublicArchitectureViewer.jsx`
- `components/`: `InfrastructureNode.jsx`, `ConfigurationPanel.jsx`, `ValidationPanel.jsx`, `SimulationPanel.jsx`, `AnalysisPanel.jsx`, `DeploymentManagerModal.jsx`, `TemplateLibraryModal.jsx`, `ImportPreviewModal.jsx`, `DesignHistoryPanel.jsx`, `DraftRecoveryBanner.jsx`, `ShareManagementModal.jsx`
- `data/`: `componentCatalog.js`, `architectureTemplates.js`
- `services/`: `api.js`
- `utils/`: `validationEngine.js`, `architectureExport.js`, `architectureImport.js`, `componentSchemas.js`, `connectionRules.js`, `simulationEngine.js`, `designHistory.js`, `draftStorage.js`

## 4. Backend architecture (`backend/app`)

- `main.py`: FastAPI entrypoint, CORS, security headers, request logging middleware, exception handlers, router registration, and `/metrics` instrumentation.
- `routers/`: `auth.py`, `users.py`, `jobs.py`, `health.py`, `designs.py`, `shares.py`, `deployments.py`, `simulations.py`, `analysis.py`.
- `security/`: JWT generation/verification, Redis token revocation, rate limiting, and ownership authorization.
- `jobs/`: Redis job queue (`queue.py`), worker (`worker.py`), and Prometheus worker metrics (`metrics.py`).
- `simulation/` & `analysis/`: Simulation state/engine and AI infrastructure analysis/what-if comparison logic.

## 5. Database architecture (`backend/app/models.py`)

```mermaid
erDiagram
    USERS ||--o{ INFRASTRUCTURE_DESIGNS : owns
    USERS ||--o{ ARCHITECTURE_SHARES : creates
    USERS ||--o{ DEPLOYMENT_JOBS : owns
    INFRASTRUCTURE_DESIGNS ||--o{ ARCHITECTURE_SHARES : shared_through
    INFRASTRUCTURE_DESIGNS ||--o{ DEPLOYMENT_JOBS : has_jobs

    USERS {
        int id PK
        string name
        string email UK
        string hashed_password
    }

    INFRASTRUCTURE_DESIGNS {
        int id PK
        string name
        text description
        json nodes
        json edges
        int owner_id FK
        datetime created_at
        datetime updated_at
    }

    ARCHITECTURE_SHARES {
        int id PK
        int design_id FK
        int owner_id FK
        string token_hash UK
        string token_preview
        string permission
        datetime expires_at
        datetime revoked_at
        datetime created_at
    }

    DEPLOYMENT_JOBS {
        int id PK
        int design_id FK
        int owner_id FK
        string idempotency_key UK
        string provider
        string status
        json approved_spec
        json logs
        text error_message
    }
```

## 6. Docker Compose services & network bindings

| Service | Image / Build | Host Port | Persistent Volume |
|---|---|---|---|
| `postgres` | `postgres:16` | `5432:5432` | `postgres_data` |
| `redis` | `redis:7-alpine` | `6379:6379` | `redis_data` |
| `backend` | `./backend` | `8000:8000` | `./backend:/app` |
| `worker` | `./backend` | Internal | `./backend:/app` |
| `prometheus` | `prom/prometheus:v3.5.0` | `127.0.0.1:9090:9090` | `prometheus_data` |
| `grafana` | `grafana/grafana:12.2.1` | `127.0.0.1:3000:3000` | `grafana_data` |
| `cadvisor` | `ghcr.io/google/cadvisor:v0.61.1` | Internal | Host read-only mounts |

## 7. Related documentation

- [API Reference](API-REFERENCE.md)
- [Observability Documentation](observability/README.md)
- [Security and Reliability](security/SECURITY-AND-RELIABILITY.md)
- [CI/CD Documentation](devops/CI-CD.md)

## 8. Architecture diagrams

Detailed Mermaid architecture diagrams are maintained in [Architecture Diagrams](ARCHITECTURE-DIAGRAMS.md), covering system context, high-level infrastructure, data flow (Level 0 & Level 1), database ERD, Infrastructure Designer workflow, security architecture, observability stack, and deployment job lifecycle.
