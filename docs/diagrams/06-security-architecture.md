# 06 — Security Architecture

## Purpose

Illustrates authentication, Redis-backed token revocation, rate limiting, ownership authorization, and public read-only sharing controls.

## Diagram

```mermaid
flowchart TB
    Client[HTTP Client] --> Headers[Security Headers Middleware]
    Headers --> AuthRoute{Endpoint Type}

    AuthRoute -->|POST /login or POST /users| RL[check_auth_rate_limit in Redis]
    RL --> Creds[Verify Password Hash & Issue JWT with jti]

    AuthRoute -->|POST /logout| Revoke[Store JWT jti in Redis Token Store]

    AuthRoute -->|Protected /designs, /shares, /deployments| JWT[verify_access_token + Check Redis Revocation]
    JWT --> Owner[_check_design_access: Verify owner_id Match]
    Owner -->|Authorized| Allow[Execute Operation]
    Owner -->|Mismatch| Deny[HTTP 403 Forbidden]

    AuthRoute -->|GET /shared/token| ShareHash[SHA-256 Hash Token & Check Expiry/Revocation]
    ShareHash -->|Valid| ReadOnly[Return Read-Only SharedDesignPublicResponse]
    ShareHash -->|Expired/Revoked| Reject[HTTP 404 / 410]
```

## Component & Flow Summary

- **Transport & Headers:** `add_security_headers` attaches `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy`.
- **Access Separation:** Private designs enforce `owner_id` ownership checks (`_check_design_access`), whereas public share links expose read-only snapshots via hashed tokens.
- **Source References:** `backend/app/main.py`, `backend/app/security/*.py`, `backend/app/routers/designs.py`, `backend/app/routers/shares.py`.
