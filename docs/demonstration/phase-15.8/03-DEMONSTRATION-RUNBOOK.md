# CloudLab — Phase 15.8.3 Product Demonstration Runbook

## 1. Demonstration Objective

Demonstrate CloudLab end-to-end across visual infrastructure design, component configuration, validation, persistence, guest sharing, simulation, deterministic AI analysis, controlled deployment workflows, and Prometheus/Grafana observability.

## 2. Target Demonstration Sequence (8–10 Minutes)

| Step | Segment | Target Time | Key Actions & Talking Points |
|---|---|---|---|
| 1 | Introduction | 0:30 | Introduce CloudLab purpose and learning/simulation goals |
| 2 | Dashboard | 0:45 | Tour main dashboard and navigation modules |
| 3 | Architecture Design | 1:30 | Build `CloudLab Three-Tier Demo` (User Traffic -> Load Balancer -> App Servers -> Database) |
| 4 | Config & Validation | 1:00 | Edit node properties, connect tiers, run validation check |
| 5 | Save, Export & Import | 0:45 | Save to PostgreSQL and export portable JSON architecture |
| 6 | Sharing & Revocation | 0:45 | Open read-only guest view in Incognito, then revoke share |
| 7 | Simulation | 1:00 | Run simulation and review component health/traffic flow |
| 8 | AI Analysis | 1:00 | Trigger architecture analysis and review recommendations |
| 9 | Deployment Workflow | 0:45 | Walk through request, approval, queue, and status lifecycle (note AWS deployment is future scope) |
| 10 | Monitoring | 0:45 | Show Prometheus `UP` targets and Grafana dashboards |
| 11 | Conclusion | 0:30 | Summarize CloudLab value and takeaways |

## 3. Demonstration Safety Rules

- Use only the dedicated `CloudLab Three-Tier Demo` design; preserve existing records.
- Never display `.env` contents, passwords, JWTs, or full share tokens on screen.
- Do not claim AWS production deployment is active.
