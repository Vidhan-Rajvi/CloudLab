# 04 — Entity Relationship Diagram

## Purpose

Documents the exact PostgreSQL relational schema implemented via SQLAlchemy in `backend/app/models.py`.

## Diagram

```mermaid
erDiagram
    USERS ||--o{ INFRASTRUCTURE_DESIGNS : owns
    USERS ||--o{ ARCHITECTURE_SHARES : creates
    USERS ||--o{ DEPLOYMENT_JOBS : owns
    INFRASTRUCTURE_DESIGNS ||--o{ ARCHITECTURE_SHARES : shared_through
    INFRASTRUCTURE_DESIGNS ||--o{ DEPLOYMENT_JOBS : has_jobs

    USERS {
        int id PK
        string name
        string email UK
        string hashed_password
    }

    INFRASTRUCTURE_DESIGNS {
        int id PK
        string name
        text description
        json nodes
        json edges
        int owner_id FK
        datetime created_at
        datetime updated_at
    }

    ARCHITECTURE_SHARES {
        int id PK
        int design_id FK
        int owner_id FK
        string token_hash UK
        string token_preview
        string permission
        datetime expires_at
        datetime revoked_at
        datetime created_at
    }

    DEPLOYMENT_JOBS {
        int id PK
        int design_id FK
        int owner_id FK
        string idempotency_key UK
        string provider
        string status
        json approved_spec
        json logs
        text error_message
        datetime created_at
        datetime approved_at
        datetime started_at
        datetime completed_at
    }
```

## Schema Details

- **`users`:** Stores registered accounts (`email` unique, `hashed_password`).
- **`infrastructure_designs`:** Stores topology graphs in JSON (`nodes` max 250, `edges` max 500 per `schemas.py`) with nullable `owner_id` FK.
- **`architecture_shares`:** Stores SHA-256 `token_hash` (unique), `token_preview`, `permission` (`viewer`), `expires_at`, and `revoked_at`.
- **`deployment_jobs`:** Stores `idempotency_key` (unique), `provider` (`docker`), lifecycle `status`, `approved_spec` JSON, `logs` JSON, and lifecycle timestamps.
- **Source References:** `backend/app/models.py`, `backend/app/schemas.py`.
