# CloudLab — User Manual

## 1. Accessing CloudLab

1. Start backend services: `docker compose up -d`
2. Start frontend dev server: `cd frontend && npm run dev -- --host 0.0.0.0`
3. Open the Vite URL in your browser and verify the Overview dashboard reports operational status.

## 2. Dashboard overview

- **Overview:** Displays live API, PostgreSQL, and Redis health status.
- **Infrastructure Designer:** Opens the interactive architecture canvas (`/designer`).
- **Simulations, Deployments, Monitoring, Settings:** Marked "Soon" as standalone sidebar pages; simulation, analysis, sharing, and deployment controls are accessed directly inside the Infrastructure Designer.

## 3. Infrastructure Designer workflows

1. **Add & connect components:** Drag components from the catalog onto the React Flow canvas and connect compatible handles (`connectionRules.js`).
2. **Configure & validate:** Click any node to edit properties in the Configuration Panel, then run the Validation Panel to inspect errors and warnings.
3. **Templates, history & draft recovery:** Load starter architectures from the Template Library, use Undo/Redo history, or restore browser-saved drafts from the recovery banner.
4. **Save & share:** Persist designs via `/designs` (enforcing owner access) and generate revocable read-only share URLs (`/shared/{token}`) via the Share Management modal.
5. **Import & export:** Export designs to JSON or preview and validate imported JSON files before loading.
6. **Simulation & AI analysis:** Run interactive failure/traffic simulations (`SimulationPanel.jsx`) and AI architecture reviews/what-if comparisons (`AnalysisPanel.jsx`).
7. **Deployment workflow:** Create, approve, reject, cancel, or retry controlled deployment jobs (`DeploymentManagerModal.jsx`).

## 4. Monitoring & troubleshooting

- Access Prometheus at `http://127.0.0.1:9090` and Grafana at `http://127.0.0.1:3000` (on the VM or via SSH port forwarding).
- Verify service health with `docker compose ps` and `curl -fsS http://127.0.0.1:8000/health/ready`.
