# CloudLab
## An AI-Powered Visual Cloud Infrastructure Learning, Simulation, Deployment & Monitoring Platform

**Academic Project Report — Draft**

---

## Project Information

| Field | Details |
|---|---|
| Project title | CloudLab — An AI-Powered Visual Cloud Infrastructure Learning, Simulation, Deployment & Monitoring Platform |
| Programme | Integrated M.Sc. IT (Cloud and Application Development) |
| Institution | To be completed with official institution details |
| Academic year | To be completed |
| Student name | To be completed |
| Enrollment / roll number | To be completed |
| Project guide | To be completed |
| Project status | Final product validation and release preparation (`v0.14.1` baseline) |

## Abstract

CloudLab is a visual cloud infrastructure learning and architecture design platform combining a React 19 + React Flow frontend with a FastAPI backend, PostgreSQL 16 persistence, Redis 7 background job processing, and an observability stack (Prometheus, Grafana, cAdvisor).

## Chapter 1 — Introduction & Objectives

- **Problem statement:** Learning and planning cloud infrastructure requires understanding multi-service topologies, configurations, and failure modes that are difficult to visualize from text alone.
- **Objectives:** Provide a visual canvas editor, component configuration schemas, architecture validation, PostgreSQL persistence, revocable share links, JSON import/export, simulation and AI-assisted analysis, controlled deployment workflows, and full observability.
- **Scope:** Covers the verified local Docker Compose environment; AWS production deployment remains postponed.

## Chapter 2 — System Requirements & Technology Stack

- **Frontend:** React 19, Vite, `@xyflow/react`.
- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic.
- **Data & Queue:** PostgreSQL 16 (`users`, `infrastructure_designs`, `architecture_shares`, `deployment_jobs`) and Redis 7.
- **Observability & DevOps:** Prometheus, Grafana, cAdvisor, Docker Compose, GitHub Actions.

## Chapter 3 — System Architecture & Design

Detailed system flowcharts, ER diagrams, and Docker service topology are documented in [Technical Architecture](TECHNICAL-ARCHITECTURE.md) and generated API specifications in [API Reference](API-REFERENCE.md).

## Chapter 4 — Implementation, Security & Validation

- **Security controls:** JWT authentication with `jti` claims, Redis token revocation on `/logout`, sliding-window rate limiting, `owner_id` authorization checks on private designs, and security response headers ([Security and Reliability](security/SECURITY-AND-RELIABILITY.md)).
- **Testing & QA evidence:** To be finalized with final test outputs, screenshots, and measurements from Modules 15.5–15.9.

## Chapter 5 — Limitations, Future Scope & Conclusion

Future enhancements include standalone dashboard views for simulations and deployments, additional cloud provider resource catalogs, and a separately validated cloud-hosted deployment. CloudLab demonstrates an extensible, production-disciplined architecture ready for `v1.0.0` release preparation.
