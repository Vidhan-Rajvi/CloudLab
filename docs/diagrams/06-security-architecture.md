# 06 — Security Architecture

## Purpose

Documents CloudLab authentication, JWT revocation, rate limiting, design ownership, public read-only designs, and secure architecture sharing.

## Diagram

```mermaid
flowchart TB
    Client[HTTP Client] --> Headers[Security Headers Middleware]
    Headers --> Routes{Requested Endpoint}

    Routes -->|POST /login| RateLimit[Redis-backed Authentication Rate Limit]
    RateLimit --> Credentials[Verify Password Hash]
    Credentials --> IssueJWT[Issue JWT with Subject and Token ID]

    Routes -->|POST /logout| VerifyLogout[Verify Access Token]
    VerifyLogout --> Revoke[Revoke JWT Token ID in Redis]

    Routes -->|Protected API Request| VerifyJWT[Verify JWT and Check Revocation]
    VerifyJWT --> DesignAccess{Design Ownership and Access}

    DesignAccess -->|Owned Design: Owner| OwnerAccess[Allow Permitted Owner Operation]
    DesignAccess -->|Owned Design: Non-owner| DenyPrivate[HTTP 403 Forbidden]
    DesignAccess -->|Unowned Design: Guest or Authenticated User, Read| PublicRead[Allow Read-only Access]
    DesignAccess -->|Unowned Design: Any Write Attempt| DenyPublicWrite[HTTP 403 Forbidden]

    OwnerAccess --> ShareManagement{Share Management?}
    ShareManagement -->|Owner Only| ManageShares[Create, List or Revoke Share Links]
    ShareManagement -->|Other Owner Operations| ProtectedOperation[Execute Authorized Operation]

    Routes -->|GET /shared/{token}| HashToken[SHA-256 Hash Supplied Token]
    HashToken --> CheckShare[Find Share and Check Expiry and Revocation]
    CheckShare -->|Valid| SharedRead[Return Read-only Shared Design]
    CheckShare -->|Expired or Revoked| RejectShare[Reject Share Access]

    ManageShares --> StoreHash[Store Token Hash, Not Raw Token]
```

## Component & Flow Summary

- **Authentication:** `POST /login` verifies credentials and issues an access token. Authentication rate limiting is backed by Redis.
- **Token Revocation:** `POST /logout` revokes the token identifier (`jti`) in Redis.
- **Private Designs:** Only the authenticated owner can access an owned design. Non-owners are denied (`HTTP 403`).
- **Unowned/Public Designs:** Guests and authenticated users can read unowned designs. Write operations are denied (`HTTP 401` / `HTTP 403`), including attempts by authenticated non-owners.
- **Share Management:** Only the design owner can create, list, or revoke share links. Unowned public designs cannot be re-shared.
- **Share Token Protection:** CloudLab stores a SHA-256 hash of the share token. The public share endpoint checks whether the token is valid, expired, or revoked and returns read-only design data.
- **Security Headers:** The security middleware adds configured response headers, including `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`.

## Source References

- `backend/app/main.py`
- `backend/app/security/`
- `backend/app/routers/auth.py`
- `backend/app/routers/designs.py`
- `backend/app/routers/shares.py`
