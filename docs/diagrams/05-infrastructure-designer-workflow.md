# 05 — Infrastructure Designer Workflow

## Purpose

Maps the user journey inside `InfrastructureDesigner.jsx` and its integrated panels/modals.

## Diagram

```mermaid
flowchart TD
    Start([Open /designer]) --> DraftCheck{Recoverable Local Draft?}
    DraftCheck -->|Yes| Restore[DraftRecoveryBanner: Restore or Discard]
    DraftCheck -->|No| Canvas[React Flow Architecture Canvas]
    Restore --> Canvas

    Canvas --> Build[Add Nodes from Catalog / Load TemplateLibraryModal]
    Build --> Connect[Connect Handles via connectionRules.js]
    Connect --> Config[Edit Properties in ConfigurationPanel]
    Config --> History[Push Snapshot to DesignHistoryPanel Undo/Redo]
    History --> Validate[Run validationEngine.js in ValidationPanel]

    Validate --> Branch{Next Action}
    Branch -->|Persist| Save[POST/PUT /designs]
    Branch -->|Transfer| Transfer[Export JSON / ImportPreviewModal]
    Branch -->|Share| Share[ShareManagementModal -> /shared/token]
    Branch -->|Simulate| Sim[SimulationPanel -> /simulations/*]
    Branch -->|Analyze| AI[AnalysisPanel -> /analysis/*]
    Branch -->|Deploy| Deploy[DeploymentManagerModal -> /deployments/*]
```

## Component & Flow Summary

- **Canvas & History:** Every graph mutation updates local draft storage (`draftStorage.js`) and bounded undo/redo history (`designHistory.js`).
- **Integrated Panels:** Simulation, AI analysis, sharing, and deployment controls live directly within `/designer` (sidebar items marked "Soon" are standalone dashboard placeholders).
- **Source References:** `frontend/src/pages/InfrastructureDesigner.jsx`, `frontend/src/components/*.jsx`, `frontend/src/utils/*.js`.
