# CloudLab — Architecture Diagrams & Technical Design

This document is the central index for CloudLab's verified technical architecture diagrams.

## Diagram Index

1. [System Context Diagram](diagrams/01-system-context.md) — Users, external boundaries, and CloudLab services
2. [High-Level System Architecture](diagrams/02-high-level-architecture.md) — Frontend, backend, database, queue, worker, and observability stack
3. [Data Flow Diagrams](diagrams/03-data-flow-diagrams.md) — Context-level (Level 0) and detailed (Level 1) data flows
4. [Entity Relationship Diagram](diagrams/04-entity-relationship-diagram.md) — Verified PostgreSQL tables, columns, keys, and relationships
5. [Infrastructure Designer Workflow](diagrams/05-infrastructure-designer-workflow.md) — Visual canvas editing, validation, persistence, sharing, and import/export
6. [Security Architecture](diagrams/06-security-architecture.md) — JWT authentication, Redis revocation, rate limiting, and access control
7. [Observability Architecture](diagrams/07-observability-architecture.md) — Structured logging, health probes, Prometheus targets, and Grafana dashboards
8. [Deployment Job Lifecycle](diagrams/08-deployment-job-lifecycle.md) — Controlled deployment job states, approval gates, and worker execution

## Verification & Scope

All diagrams reflect the verified local Docker Compose implementation (`v0.14.1` baseline). AWS production deployment remains postponed and is not represented as live.
