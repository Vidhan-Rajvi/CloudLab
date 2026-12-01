import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.models import ArchitectureShare, InfrastructureDesign
from app.routers.designs import _check_design_access, get_optional_user
from app.schemas import (
    DesignResponse,
    ShareCreateRequest,
    ShareCreateResponse,
    SharedDesignPublicResponse,
    ShareResponse,
)
from app.utils.logger import get_logger
from config.session import get_db

logger = get_logger("cloudlab.shares")

router = APIRouter(tags=["Architecture Sharing"])


def hash_share_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _normalize_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def compute_share_status(share: ArchitectureShare, now: Optional[datetime] = None) -> str:
    current = now or datetime.now(timezone.utc)
    if share.revoked_at is not None:
        return "revoked"
    expires_at = _normalize_utc(share.expires_at)
    if expires_at is not None and expires_at <= current:
        return "expired"
    return "active"


def serialize_share(share: ArchitectureShare) -> ShareResponse:
    return ShareResponse(
        id=share.id,
        design_id=share.design_id,
        owner_id=share.owner_id,
        token_preview=share.token_preview,
        permission=share.permission,
        status=compute_share_status(share),
        expires_at=share.expires_at,
        revoked_at=share.revoked_at,
        created_at=share.created_at,
    )


def _get_authorized_design(
    design_id: int,
    db: Session,
    current_user: Optional[dict],
) -> InfrastructureDesign:
    design = db.query(InfrastructureDesign).filter(InfrastructureDesign.id == design_id).first()
    if not design:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Infrastructure design {design_id} not found.",
        )
    _check_design_access(design, current_user, require_write=True)
    return design


@router.post(
    "/designs/{design_id}/shares",
    response_model=ShareCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_architecture_share(
    design_id: int,
    payload: ShareCreateRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    design = _get_authorized_design(design_id, db, current_user)

    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_share_token(raw_token)
    token_preview = f"{raw_token[:6]}...{raw_token[-4:]}"
    expires_at = (
        datetime.now(timezone.utc) + timedelta(hours=payload.expires_in_hours)
        if payload.expires_in_hours
        else None
    )

    owner_id = (
        current_user.get("user_id")
        if current_user and current_user.get("user_id") is not None
        else design.owner_id
    )

    share = ArchitectureShare(
        design_id=design.id,
        owner_id=owner_id,
        token_hash=token_hash,
        token_preview=token_preview,
        permission=payload.permission,
        expires_at=expires_at,
    )
    db.add(share)
    db.commit()
    db.refresh(share)

    logger.info(
        "Created architecture share link",
        extra={"design_id": design.id, "share_id": share.id, "permission": share.permission},
    )

    return ShareCreateResponse(
        id=share.id,
        design_id=share.design_id,
        owner_id=share.owner_id,
        token_preview=share.token_preview,
        permission=share.permission,
        status=compute_share_status(share),
        expires_at=share.expires_at,
        revoked_at=share.revoked_at,
        created_at=share.created_at,
        share_token=raw_token,
        share_path=f"/shared/{raw_token}",
    )


@router.get("/designs/{design_id}/shares", response_model=List[ShareResponse])
def list_architecture_shares(
    design_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    _get_authorized_design(design_id, db, current_user)

    shares = (
        db.query(ArchitectureShare)
        .filter(ArchitectureShare.design_id == design_id)
        .order_by(ArchitectureShare.created_at.desc(), ArchitectureShare.id.desc())
        .all()
    )
    return [serialize_share(item) for item in shares]


@router.delete("/designs/{design_id}/shares/{share_id}")
def revoke_architecture_share(
    design_id: int,
    share_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    _get_authorized_design(design_id, db, current_user)

    share = (
        db.query(ArchitectureShare)
        .filter(
            ArchitectureShare.id == share_id,
            ArchitectureShare.design_id == design_id,
        )
        .first()
    )
    if not share:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Share link {share_id} not found for design {design_id}.",
        )

    if share.revoked_at is None:
        share.revoked_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(share)

    logger.info(
        "Revoked architecture share link",
        extra={"design_id": design_id, "share_id": share.id},
    )
    return {
        "message": "Share link revoked successfully.",
        "share": serialize_share(share),
    }


@router.get("/shared/{token}", response_model=SharedDesignPublicResponse)
def resolve_shared_architecture(
    token: str,
    db: Session = Depends(get_db),
):
    clean_token = (token or "").strip()
    if len(clean_token) < 16:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid architecture share link.",
        )

    token_hash = hash_share_token(clean_token)
    share = (
        db.query(ArchitectureShare)
        .filter(ArchitectureShare.token_hash == token_hash)
        .first()
    )
    if not share:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This share link is invalid or no longer exists.",
        )

    share_status = compute_share_status(share)
    if share_status == "revoked":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This share link has been revoked by the architecture owner.",
        )
    if share_status == "expired":
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="This share link has expired.",
        )

    design = (
        db.query(InfrastructureDesign)
        .filter(InfrastructureDesign.id == share.design_id)
        .first()
    )
    if not design:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The shared architecture could not be found.",
        )

    return SharedDesignPublicResponse(
        share_id=share.id,
        permission=share.permission,
        expires_at=share.expires_at,
        design=DesignResponse.model_validate(design),
    )
