# CloudLab API Reference

Generated directly from the running FastAPI OpenAPI schema.

- **API title:** CloudLab API
- **API version:** 1.0.0
- **Schema source:** `http://127.0.0.1:8000/openapi.json`
- **Generated (UTC):** 2026-12-02T18:34:43.855138+00:00

Interactive docs are available at `/docs` (Swagger UI) and `/redoc` (ReDoc) while the backend is running.

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | `/` | Read Root |  |
| `POST` | `/analysis/run` | Run Infrastructure Analysis | AI Infrastructure Analysis |
| `POST` | `/analysis/what-if/compare` | Compare Proposed Improvement | AI Infrastructure Analysis |
| `GET` | `/db` | Test Database |  |
| `GET` | `/deployments` | List Deployments | Deployment Engine |
| `POST` | `/deployments` | Create Deployment Request | Deployment Engine |
| `GET` | `/deployments/{job_id}` | Get Deployment Status | Deployment Engine |
| `POST` | `/deployments/{job_id}/approve` | Approve Deployment Request | Deployment Engine |
| `POST` | `/deployments/{job_id}/cancel` | Cancel Deployment Request | Deployment Engine |
| `POST` | `/deployments/{job_id}/reject` | Reject Deployment Request | Deployment Engine |
| `POST` | `/deployments/{job_id}/retry` | Retry Failed Deployment | Deployment Engine |
| `GET` | `/designs` | List Designs | Infrastructure Designs |
| `POST` | `/designs` | Create Design | Infrastructure Designs |
| `GET` | `/designs/{design_id}` | Get Design | Infrastructure Designs |
| `PUT` | `/designs/{design_id}` | Update Design | Infrastructure Designs |
| `DELETE` | `/designs/{design_id}` | Delete Design | Infrastructure Designs |
| `GET` | `/designs/{design_id}/shares` | List Architecture Shares | Architecture Sharing |
| `POST` | `/designs/{design_id}/shares` | Create Architecture Share | Architecture Sharing |
| `DELETE` | `/designs/{design_id}/shares/{share_id}` | Revoke Architecture Share | Architecture Sharing |
| `GET` | `/health` | Health |  |
| `GET` | `/health/live` | Liveness Check | Health Checks |
| `GET` | `/health/ready` | Readiness Check | Health Checks |
| `POST` | `/jobs` | Submit Job | Jobs |
| `GET` | `/jobs/{job_id}` | Get Job Status | Jobs |
| `POST` | `/login` | Login | Authentication |
| `POST` | `/logout` | Logout | Authentication |
| `GET` | `/redis` | Test Redis |  |
| `GET` | `/shared/{token}` | Resolve Shared Architecture | Architecture Sharing |
| `POST` | `/simulations/start` | Start Simulation | Infrastructure Simulation Engine |
| `POST` | `/simulations/what-if/compare` | Compare What If Scenario | Infrastructure Simulation Engine |
| `GET` | `/simulations/{simulation_id}` | Get Simulation | Infrastructure Simulation Engine |
| `POST` | `/simulations/{simulation_id}/actions` | Control Simulation | Infrastructure Simulation Engine |
| `GET` | `/users` | Read Users | Users |
| `POST` | `/users` | Register User | Users |
| `POST` | `/users/lock-test` | Lock Test | Users |
| `GET` | `/users/{user_id}` | Read User | Users |

**Total documented operations:** 36

## Regeneration

```bash
python3 scripts/docs/generate_api_reference.py
```
