# CloudLab — Project Overview

## 1. Introduction

CloudLab is an AI-powered visual cloud infrastructure learning, simulation, deployment, and monitoring platform. It combines a React frontend, FastAPI backend, PostgreSQL persistence, Redis-backed background processing, and an observability stack.

## 2. Problem definition

Cloud infrastructure involves multiple resources, configurations, dependencies, and communication relationships that can be difficult to understand from text-only material. CloudLab provides a visual architecture workspace supported by backend services.

## 3. Proposed solution

CloudLab provides a visual infrastructure designer with component configuration, validation, saving, sharing, import/export, simulation, AI-assisted analysis, and deployment workflow management.

## 4. Project objectives

1. Develop a visual infrastructure architecture editor.
2. Represent infrastructure components and their relationships.
3. Support component configuration and architecture validation.
4. Persist architecture designs in PostgreSQL.
5. Support controlled, revocable architecture sharing.
6. Provide architecture import and export utilities.
7. Provide simulation and AI infrastructure analysis modules.
8. Provide deployment job lifecycle management.
9. Support asynchronous background processing via Redis.
10. Monitor application and container health and performance.
11. Apply authentication, authorization, and data-protection controls.

## 5. Project scope & boundaries

The current verified environment is a local VMware Ubuntu development environment using Docker Compose. AWS production deployment remains postponed. Dashboard navigation items marked "Soon" represent planned standalone pages, while simulation, analysis, sharing, and deployment modals are integrated inside the Infrastructure Designer.

## 6. Intended users

- Students learning cloud infrastructure concepts.
- Educators demonstrating infrastructure architecture.
- Developers and technical teams exploring architecture structures.

## 7. Functional & non-functional requirements

- **Functional:** Visual canvas editing, component configuration, architecture validation, design CRUD with ownership checks, share links, JSON import/export, simulation, AI analysis, deployment approval workflows, background jobs, and health/metrics endpoints.
- **Non-functional:** Maintainability, reliability, security (JWT revocation, rate limiting), observability (structured logs, Prometheus, Grafana), and data protection (verified backups).

## 8. Technology selection

| Technology | Role |
|---|---|
| React 19 & Vite | Frontend framework and build tooling |
| React Flow (`@xyflow/react`) | Visual node-and-edge editor |
| FastAPI & SQLAlchemy | Backend HTTP API and ORM |
| PostgreSQL 16 & Redis 7 | Persistent relational storage and job queue/cache |
| Prometheus, Grafana & cAdvisor | Metrics collection, dashboards, and container monitoring |
| Docker Compose & GitHub Actions | Local multi-service orchestration and CI/CD |

## 9. Limitations and future scope

- AWS production deployment is postponed.
- Additional cloud resource types, expanded simulation rules, and standalone dashboard pages are planned for future iterations.
