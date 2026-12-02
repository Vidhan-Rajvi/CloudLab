# 08 — Deployment Job Lifecycle

## Purpose

Documents the state transitions and human-in-the-loop approval flow for controlled deployment jobs (`DeploymentJob`).

## Diagram

```mermaid
stateDiagram-v2
    [*] --> pending_approval : POST /deployments (with optional idempotency_key)
    pending_approval --> rejected : POST /deployments/{id}/reject
    pending_approval --> cancelled : POST /deployments/{id}/cancel
    pending_approval --> queued : POST /deployments/{id}/approve (enqueue to Redis)

    queued --> running : Worker dequeues job (worker.py)
    queued --> cancelled : POST /deployments/{id}/cancel

    running --> completed : Controlled deployment spec succeeds
    running --> failed : Execution error or simulate_failure=true

    failed --> pending_approval : POST /deployments/{id}/retry
    rejected --> [*]
    cancelled --> [*]
    completed --> [*]
```

## State & Flow Summary

- **Human Approval Gate:** Jobs start in `pending_approval` with a generated `approved_spec` and cannot execute until explicitly approved via `/deployments/{id}/approve`.
- **Asynchronous Execution:** Approval enqueues the job in Redis for `cloudlab-worker` (`backend/app/jobs/worker.py`), which records structured log entries in `deployment_jobs.logs`.
- **Scope Boundary:** Currently supports controlled local `docker` workflow specifications; AWS production execution remains postponed.
- **Source References:** `backend/app/routers/deployments.py`, `backend/app/services/deployment_engine.py`, `backend/app/jobs/worker.py`.
