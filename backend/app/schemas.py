from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, Field


# -----------------------------
# User Schemas
# -----------------------------
class UserCreate(BaseModel):
    name: str = Field(
        min_length=2,
        max_length=100,
        description="User Name"
    )
    email: str = Field(
        min_length=5,
        max_length=100,
        pattern=r"^[\w\.-]+@[\w\.-]+\.\w+\$",
        description="User Email"
    )
    password: str = Field(
        min_length=8,
        max_length=100,
        description="User Password"
    )


class UserResponse(BaseModel):
    id: int
    name: str
    email: str

    class Config:
        from_attributes = True


# -----------------------------
# Authentication Schemas
# -----------------------------
class LoginRequest(BaseModel):
    email: str = Field(
        min_length=5,
        max_length=100,
        pattern=r"^[\w\.-]+@[\w\.-]+\.\w+\$",
        description="User Email"
    )
    password: str = Field(
        min_length=8,
        description="User Password"
    )


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: str | None = None


# -----------------------------
# Infrastructure Design Schemas (Phase 9.6)
# -----------------------------
class DesignCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120, description="Design name")
    description: Optional[str] = Field(default="", max_length=1000)
    nodes: List[dict[str, Any]] = Field(default_factory=list, max_length=250)
    edges: List[dict[str, Any]] = Field(default_factory=list, max_length=500)


class DesignUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=1000)
    nodes: Optional[List[dict[str, Any]]] = Field(default=None, max_length=250)
    edges: Optional[List[dict[str, Any]]] = Field(default=None, max_length=500)


class DesignSummary(BaseModel):
    id: int
    name: str
    description: Optional[str] = ""
    node_count: int = 0
    edge_count: int = 0
    owner_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime


class DesignResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = ""
    nodes: List[dict[str, Any]] = Field(default_factory=list)
    edges: List[dict[str, Any]] = Field(default_factory=list)
    owner_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# -----------------------------
# Architecture Sharing Schemas (Phase 9.10 Module A)
# -----------------------------
class ShareCreateRequest(BaseModel):
    permission: str = Field(default="viewer", pattern="^viewer$")
    expires_in_hours: Optional[int] = Field(default=168, ge=1, le=8760)


class ShareResponse(BaseModel):
    id: int
    design_id: int
    owner_id: Optional[int] = None
    token_preview: str
    permission: str
    status: str
    expires_at: Optional[datetime] = None
    revoked_at: Optional[datetime] = None
    created_at: datetime


class ShareCreateResponse(ShareResponse):
    share_token: str
    share_path: str


class SharedDesignPublicResponse(BaseModel):
    share_id: int
    permission: str
    expires_at: Optional[datetime] = None
    design: DesignResponse


# -----------------------------
# Deployment Engine Schemas (Phase 9.10 Module B)
# -----------------------------
class DeploymentCreateRequest(BaseModel):
    design_id: int
    provider: str = Field(default="docker", pattern="^docker$")
    idempotency_key: Optional[str] = Field(default=None, max_length=100)
    validation_summary: Optional[dict[str, Any]] = None


class DeploymentApprovalRequest(BaseModel):
    confirm_plan: bool = Field(default=True)
    simulate_failure: bool = Field(default=False)


class DeploymentJobResponse(BaseModel):
    id: int
    design_id: int
    design_name: Optional[str] = None
    owner_id: Optional[int] = None
    provider: str
    status: str
    approved_spec: dict[str, Any] = Field(default_factory=dict)
    logs: List[dict[str, Any]] = Field(default_factory=list)
    error_message: Optional[str] = None
    created_at: datetime
    approved_at: Optional[datetime] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
