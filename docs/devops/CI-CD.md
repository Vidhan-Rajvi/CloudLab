# CloudLab CI/CD and DevOps

## Pipeline

1. Pull requests run frontend tests, lint, and production build.
2. Pull requests run backend pytest tests and Python compilation checks.
3. Repository security scanning reports vulnerabilities and configuration issues.
4. Merges to main build and publish backend and frontend container images.
5. Version tags publish versioned container images.
6. Staging deployment is performed deliberately and verified before release.

## Container registry

- Backend: ghcr.io/<github-owner>/cloudlab-backend
- Frontend: ghcr.io/<github-owner>/cloudlab-frontend

## Required repository protections

- Require pull requests for changes to main.
- Require CI checks before merging.
- Do not expose deployment credentials to pull-request workflows.
- Keep environment secrets out of Git and container build contexts.

## Manual staging deployment

1. Confirm the intended image tags in GitHub Packages.
2. Back up the current deployment configuration.
3. Pull the selected image versions on the staging host.
4. Update only the staging deployment image references.
5. Start or update the staging services.
6. Verify frontend access, backend readiness, PostgreSQL, and Redis.
7. Review application logs and monitoring.
8. Retain the previous image tags for rollback.

## Rollback

Restore the previous known-good image tags in the staging deployment configuration and restart the affected services. Do not delete PostgreSQL, Redis, Grafana, or Prometheus volumes as part of rollback.

## Secrets

Never commit .env files, API keys, database passwords, or deployment private keys.
