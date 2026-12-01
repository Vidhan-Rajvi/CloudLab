from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import patch
import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.routers.designs import _check_design_access
from app.routers.shares import compute_share_status, hash_share_token
from app.schemas import DesignCreate
from app.security.jwt import create_access_token, verify_access_token
from app.security.password import hash_password, verify_password


def test_password_hashing_and_verification():
    hashed = hash_password("StrongPass123!")
    assert hashed != "StrongPass123!"
    assert verify_password("StrongPass123!", hashed) is True
    assert verify_password("WrongPass123!", hashed) is False


def test_jwt_lifecycle_claims_expiry_and_revocation():
    with patch("app.security.jwt.is_token_revoked", return_value=False):
        token = create_access_token({"sub": "student@cloudlab.local", "user_id": 42})
        payload = verify_access_token(token)
        assert payload is not None
        assert payload["sub"] == "student@cloudlab.local"
        assert payload["user_id"] == 42
        assert "jti" in payload and len(payload["jti"]) >= 32
        assert "exp" in payload and "iat" in payload

    # Revoked token must be rejected
    with patch("app.security.jwt.is_token_revoked", return_value=True):
        assert verify_access_token(token) is None

    # Expired token must be rejected
    expired_token = create_access_token(
        {"sub": "student@cloudlab.local", "user_id": 42},
        expires_delta=timedelta(seconds=-5),
    )
    with patch("app.security.jwt.is_token_revoked", return_value=False):
        assert verify_access_token(expired_token) is None

    # Malformed token must be rejected
    assert verify_access_token("not-a-valid-jwt") is None


def test_design_access_enforces_owner_and_guest_read_only_rules():
    private_design = SimpleNamespace(owner_id=10)
    public_design = SimpleNamespace(owner_id=None)

    # Owner allowed read & write on private design
    _check_design_access(private_design, {"user_id": 10}, require_write=False)
    _check_design_access(private_design, {"user_id": 10}, require_write=True)

    # Guest or other user blocked on private design
    with pytest.raises(HTTPException) as exc_guest:
        _check_design_access(private_design, None, require_write=False)
    assert exc_guest.value.status_code == 403

    with pytest.raises(HTTPException) as exc_other:
        _check_design_access(private_design, {"user_id": 99}, require_write=False)
    assert exc_other.value.status_code == 403

    # Guest allowed read-only on unowned design, blocked on write/manage
    _check_design_access(public_design, None, require_write=False)
    with pytest.raises(HTTPException) as exc_guest_write:
        _check_design_access(public_design, None, require_write=True)
    assert exc_guest_write.value.status_code == 401


def test_share_status_lifecycle():
    now = datetime.now(timezone.utc)
    active_share = SimpleNamespace(revoked_at=None, expires_at=now + timedelta(hours=2))
    expired_share = SimpleNamespace(revoked_at=None, expires_at=now - timedelta(minutes=1))
    revoked_share = SimpleNamespace(revoked_at=now, expires_at=now + timedelta(hours=2))

    assert compute_share_status(active_share, now=now) == "active"
    assert compute_share_status(expired_share, now=now) == "expired"
    assert compute_share_status(revoked_share, now=now) == "revoked"
    assert len(hash_share_token("sample-token")) == 64


def test_design_create_enforces_node_limit():
    oversized_nodes = [{"id": f"n-{i}"} for i in range(251)]
    with pytest.raises(ValidationError):
        DesignCreate(name="Oversized Canvas", nodes=oversized_nodes, edges=[])


def test_production_jwt_secret_enforcement():
    import os
    from app.security.jwt import resolve_jwt_secret, DEFAULT_DEV_SECRET

    with patch.dict(os.environ, {"CLOUDLAB_ENV": "production", "JWT_SECRET_KEY": ""}, clear=False):
        with pytest.raises(RuntimeError):
            resolve_jwt_secret()

    with patch.dict(os.environ, {"CLOUDLAB_ENV": "production", "JWT_SECRET_KEY": DEFAULT_DEV_SECRET}, clear=False):
        with pytest.raises(RuntimeError):
            resolve_jwt_secret()

    strong_secret = "x" * 48
    with patch.dict(os.environ, {"CLOUDLAB_ENV": "production", "JWT_SECRET_KEY": strong_secret}, clear=False):
        assert resolve_jwt_secret() == strong_secret


def test_authenticated_users_cannot_modify_unowned_guest_designs():
    public_design = SimpleNamespace(owner_id=None)

    # Anonymous and authenticated users may view guest/public designs
    assert _check_design_access(public_design, None, require_write=False) is None
    assert _check_design_access(public_design, {"user_id": 10}, require_write=False) is None
    assert _check_design_access(public_design, {"user_id": 99}, require_write=False) is None

    # Authenticated users cannot modify or manage unowned guest designs (403 Forbidden)
    for user in ({"user_id": 10}, {"user_id": 99}):
        with pytest.raises(HTTPException) as exc:
            _check_design_access(public_design, user, require_write=True)
        assert exc.value.status_code == 403
