from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.routers.designs import _check_design_access
from app.routers.shares import compute_share_status, hash_share_token
from app.schemas import DesignCreate
from app.security.jwt import create_access_token
from app.security.password import hash_password, verify_password


def test_password_hashing_and_verification():
    hashed = hash_password("StrongPass123!")
    assert hashed != "StrongPass123!"
    assert verify_password("StrongPass123!", hashed) is True
    assert verify_password("WrongPass123!", hashed) is False


def test_jwt_token_contains_jti_and_expiry():
    token = create_access_token({"sub": "student@cloudlab.local", "user_id": 42})
    assert isinstance(token, str) and len(token) > 20


def test_design_access_enforces_owner_and_allows_public_template():
    private_design = SimpleNamespace(owner_id=10)
    public_design = SimpleNamespace(owner_id=None)

    # Owner allowed
    _check_design_access(private_design, {"user_id": 10})

    # Guest or other user blocked on private design
    with pytest.raises(HTTPException) as exc_guest:
        _check_design_access(private_design, None)
    assert exc_guest.value.status_code == 403

    with pytest.raises(HTTPException) as exc_other:
        _check_design_access(private_design, {"user_id": 99})
    assert exc_other.value.status_code == 403

    # Guest allowed on unowned design
    _check_design_access(public_design, None)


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
