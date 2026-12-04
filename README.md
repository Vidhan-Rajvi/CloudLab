# CloudLab

### An AI-Powered Visual Cloud Infrastructure Learning, Simulation, Deployment & Monitoring Platform

CloudLab is an educational cloud infrastructure platform designed to help users visually design infrastructure architectures, configure resources, validate architecture structures, and explore infrastructure-related workflows.

The project combines a React-based visual interface with a FastAPI backend, PostgreSQL persistence, Redis-backed background processing, and an observability stack.

> **Project status:** Final product validation and release preparation.
> **Last confirmed application release tag:** `v0.14.1`.
> **Deployment note:** AWS production deployment is outside the scope of the currently verified environment and remains postponed.

---

## Key capabilities

- **Infrastructure designer:** React-based architecture editor using React Flow (`@xyflow/react`).
- **Component catalog:** Infrastructure component definitions, configuration schemas, and connection rules.
- **Architecture validation & transfer:** Client-side validation engine, JSON import/export, starter templates, undo/redo history, and draft recovery.
- **Architecture persistence & sharing:** Backend APIs and PostgreSQL models for saved designs and revocable read-only share links (`/shared/{token}`).
- **Simulation & AI infrastructure analysis:** Interactive failure/traffic simulation, what-if comparisons, and automated architecture analysis.
- **Deployment workflow & background jobs:** Deployment job approval/lifecycle endpoints and Redis-backed asynchronous worker processing.
- **Observability & security:** Structured JSON logs, health probes, Prometheus metrics, Grafana dashboards, cAdvisor, JWT revocation, and rate limiting.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Flow (`@xyflow/react`) |
| Backend | Python, FastAPI, SQLAlchemy |
| Database & Queue | PostgreSQL 16, Redis 7, Python Background Worker |
| Observability | Prometheus, Grafana, cAdvisor |
| Orchestration & CI/CD | Docker Compose, GitHub Actions |

## System architecture

```text
User -> React + Vite Frontend -> FastAPI Backend -> PostgreSQL
                                        |
                                        +-> Redis -> Background Worker

Observability: FastAPI / Worker / cAdvisor -> Prometheus -> Grafana
```

See [Technical Architecture](docs/TECHNICAL-ARCHITECTURE.md) for further details.

## Running the platform

```bash
cd ~/cloudlab
docker compose up -d
docker compose ps
curl -fsS [http://127.0.0.1:8000/health/live](http://127.0.0.1:8000/health/live)
curl -fsS [http://127.0.0.1:8000/health/ready](http://127.0.0.1:8000/health/ready)
```

Start the frontend in a separate terminal:

```bash
cd ~/cloudlab/frontend
npm install
npm run dev -- --host 0.0.0.0
```

## Testing

```bash
cd ~/cloudlab/frontend && npm test && npm run lint && npm run build
cd ~/cloudlab && docker compose exec -T backend pytest -q
```

## API documentation

- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

See [API Reference](docs/API-REFERENCE.md).

## Monitoring and observability

- Prometheus: `http://127.0.0.1:9090`
- Grafana: `http://127.0.0.1:3000`
- Backend metrics: `http://127.0.0.1:8000/metrics`

See [Observability Documentation](docs/observability/README.md).

## Security and data protection

See [Security and Reliability](docs/security/SECURITY-AND-RELIABILITY.md). Never commit `.env` files, secrets, or credentials.

## Database backup and recovery

```bash
./scripts/db/backup_postgres.sh
./scripts/db/verify_restore.sh ~/cloudlab-backups/your-backup.dump
```

## Project documentation

| Document | Description |
|---|---|
| [Project Overview](docs/PROJECT-OVERVIEW.md) | Problem, objectives, scope, requirements, and modules |
| [Technical Architecture](docs/TECHNICAL-ARCHITECTURE.md) | Application components, ER diagram, and infrastructure |
| [User Manual](docs/USER-MANUAL.md) | User workflows and interface guidance |
| [Developer Guide](docs/DEVELOPER-GUIDE.md) | Development environment and contribution workflow |
| [API Reference](docs/API-REFERENCE.md) | Generated API paths and operations |
| [Academic Project Report](docs/PROJECT-REPORT.md) | Project report draft |
| [Changelog](docs/CHANGELOG.md) | Release and development history |
| [Observability](docs/observability/README.md) | Monitoring and logging documentation |
| [Security and Reliability](docs/security/SECURITY-AND-RELIABILITY.md) | Security controls and recovery |
| [CI/CD](docs/devops/CI-CD.md) | Automation and image publishing workflow |
| [System Requirements](docs/deployment/phase-15.7/01-SYSTEM-REQUIREMENTS.md) | Verified Ubuntu, Docker, Node.js, port, and volume prerequisites |
| [Installation Guide](docs/deployment/phase-15.7/02-INSTALLATION-GUIDE.md) | Step-by-step repository, Compose, backend, and frontend setup |
| [Environment Configuration](docs/deployment/phase-15.7/03-ENVIRONMENT-CONFIGURATION.md) | Environment variables, `.env` placeholder template, and security notes |
| [Deployment & Operations](docs/deployment/phase-15.7/04-DEPLOYMENT-AND-OPERATIONS.md) | Routine startup, shutdown, logs, health checks, and SSH tunnels |
| [Backup & Restore](docs/deployment/phase-15.7/05-BACKUP-AND-RESTORE.md) | PostgreSQL backup creation and temporary database restore verification |
| [Troubleshooting](docs/deployment/phase-15.7/06-TROUBLESHOOTING.md) | Diagnostics and safe recovery procedures for common issues |
| [UI/UX Review](docs/demonstration/phase-15.8/01-UX-REVIEW.md) | Final pre-demonstration UI and UX inspection report |
| [Screenshot Inventory](docs/demonstration/phase-15.8/02-SCREENSHOT-INVENTORY.md) | Collection of 10 verified application screenshots |
| [Demonstration Runbook](docs/demonstration/phase-15.8/03-DEMONSTRATION-RUNBOOK.md) | Repeatable 8–10 minute end-to-end demo script |
| [Presentation Outline](docs/demonstration/phase-15.8/04-PRESENTATION-OUTLINE.md) | 12-slide project presentation structure |
| [Demo Recording Record](docs/demonstration/phase-15.8/05-DEMO-RECORDING-RECORD.md) | Metadata and quality verification for the recorded demo video |

## Limitations and future scope

- Completing and integrating additional standalone dashboard pages currently marked "Soon".
- Extending cloud-provider-specific resource models and provider execution integrations.
- AWS production deployment remains postponed and is not claimed as completed.

## License

See the [LICENSE](LICENSE) file for the project's license terms.
