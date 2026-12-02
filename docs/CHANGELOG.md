# CloudLab Changelog

## [Unreleased] — Phase 15 Final Product Validation

### Documentation

- Created professional project `README.md`.
- Added `docs/PROJECT-OVERVIEW.md`, `docs/TECHNICAL-ARCHITECTURE.md`, `docs/USER-MANUAL.md`, `docs/DEVELOPER-GUIDE.md`, and `docs/PROJECT-REPORT.md`.
- Generated `docs/API-REFERENCE.md` directly from the running FastAPI OpenAPI schema via `scripts/docs/generate_api_reference.py`.

- Created `docs/ARCHITECTURE-DIAGRAMS.md` and eight verified Mermaid diagrams in `docs/diagrams/` (Phase 15.4).

### Validation

- Phase 15.1 release readiness audit completed.
- Phase 15.2 platform integration testing completed.

## [0.14.1] — Confirmed Release Checkpoint (`42c9c20`)

- Merged Phase 14 security-hardening controls (ownership checks on design writes and production JWT secret enforcement).
- Preserved existing observability (`docs/observability/`), security (`docs/security/`), and CI/CD (`docs/devops/`) documentation.
