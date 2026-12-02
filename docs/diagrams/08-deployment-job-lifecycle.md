# 08 — Deployment Job Lifecycle

## Purpose

Documents the exact PostgreSQL `DeploymentJob` states and transitions implemented in `deployments.py` and `worker.py` (distinct from Redis queue statuses).

## Diagram

```mermaid
stateDiagram-v2
    [*] --> pending_approval : POST /deployments (optional idempotency_key)
    pending_approval --> rejected : POST /deployments/{id}/reject
    pending_approval --> cancelled : POST /deployments/{id}/cancel
    pending_approval --> queued : POST /deployments/{id}/approve (enqueue to Redis)

    queued --> running : Worker dequeues job (worker.py)
    queued --> cancelled : POST /deployments/{id}/cancel

    running --> succeeded : Controlled deployment succeeds
    running --> failed : Execution error or simulate_failure=true

    failed --> queued : POST /deployments/{id}/retry (re-queued in Redis)
    cancelled --> queued : POST /deployments/{id}/retry (re-queued in Redis)
    rejected --> [*]
    succeeded --> [*]
```

## State & Flow Summary

- **Human Approval Gate:** Jobs start in `pending_approval` with a generated `approved_spec` and cannot execute until explicitly approved via `/deployments/{id}/approve`.
- **Asynchronous Execution:** Approval enqueues the task in Redis for `cloudlab-worker`, which sets `running`, appends structured entries to `deployment_jobs.logs`, and finishes in `succeeded` or `failed`.
- **Retry Behavior:** Calling `/deployments/{id}/retry` on a `failed` or `cancelled` job resets timestamps/errors and transitions it directly back to `queued`.
- **Scope Boundary:** Supports controlled local `docker` workflow specifications; AWS production execution remains postponed.
- **Source References:** `backend/app/routers/deployments.py`, `backend/app/services/deployment_engine.py`, `backend/app/jobs/worker.py`.
