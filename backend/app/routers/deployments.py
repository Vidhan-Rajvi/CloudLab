from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.jobs.queue import create_job
from app.models import DeploymentJob, InfrastructureDesign
from app.routers.designs import _check_design_access, get_optional_user
from app.schemas import (
    DeploymentApprovalRequest,
    DeploymentCreateRequest,
    DeploymentJobResponse,
)
from app.services.deployment_engine import (
    build_controlled_deployment_spec,
    make_log_entry,
)
from app.utils.logger import get_logger
from config.session import get_db

logger = get_logger("cloudlab.deployments")

router = APIRouter(
    prefix="/deployments",
    tags=["Deployment Engine"],
)


def _serialize_deployment(
    job: DeploymentJob,
    design_name: Optional[str] = None,
) -> DeploymentJobResponse:
    resolved_name = design_name or (job.approved_spec or {}).get("design_name")
    return DeploymentJobResponse(
        id=job.id,
        design_id=job.design_id,
        design_name=resolved_name,
        owner_id=job.owner_id,
        provider=job.provider,
        status=job.status,
        approved_spec=job.approved_spec or {},
        logs=job.logs or [],
        error_message=job.error_message,
        created_at=job.created_at,
        approved_at=job.approved_at,
        started_at=job.started_at,
        completed_at=job.completed_at,
    )


def _get_authorized_deployment(
    job_id: int,
    db: Session,
    current_user: Optional[dict],
) -> DeploymentJob:
    job = db.query(DeploymentJob).filter(DeploymentJob.id == job_id).first()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Deployment job #{job_id} not found.",
        )
    if job.owner_id is not None:
        user_id = current_user.get("user_id") if current_user else None
        if user_id != job.owner_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access or manage this deployment job.",
            )
    return job


@router.post("", response_model=DeploymentJobResponse, status_code=status.HTTP_201_CREATED)
def create_deployment_request(
    payload: DeploymentCreateRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    if payload.idempotency_key:
        existing = (
            db.query(DeploymentJob)
            .filter(DeploymentJob.idempotency_key == payload.idempotency_key)
            .first()
        )
        if existing:
            return _serialize_deployment(existing)

    design = (
        db.query(InfrastructureDesign)
        .filter(InfrastructureDesign.id == payload.design_id)
        .first()
    )
    if not design:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Infrastructure design {payload.design_id} not found.",
        )

    _check_design_access(design, current_user)

    try:
        approved_spec = build_controlled_deployment_spec(
            design=design,
            provider=payload.provider,
            validation_summary=payload.validation_summary,
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(err),
        ) from err

    owner_id = (
        current_user.get("user_id")
        if current_user and current_user.get("user_id") is not None
        else design.owner_id
    )

    initial_log = make_log_entry(
        "INFO",
        "created",
        f"Deployment plan prepared for '{design.name}' ({approved_spec['node_count']} resources). Awaiting explicit owner approval.",
    )

    job = DeploymentJob(
        design_id=design.id,
        owner_id=owner_id,
        idempotency_key=payload.idempotency_key,
        provider=payload.provider,
        status="pending_approval",
        approved_spec=approved_spec,
        logs=[initial_log],
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    logger.info(
        "Created deployment request awaiting approval",
        extra={"deployment_id": job.id, "design_id": design.id},
    )
    return _serialize_deployment(job, design.name)


@router.post("/{job_id}/approve", response_model=DeploymentJobResponse)
def approve_deployment_request(
    job_id: int,
    payload: DeploymentApprovalRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    job = _get_authorized_deployment(job_id, db, current_user)

    if not payload.confirm_plan:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Explicit plan confirmation is required before queuing deployment.",
        )

    if job.status in {"queued", "running", "succeeded"}:
        return _serialize_deployment(job)

    if job.status != "pending_approval":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot approve deployment job in status '{job.status}'.",
        )

    now = datetime.now(timezone.utc)
    logs = list(job.logs or [])
    logs.append(
        make_log_entry(
            "INFO",
            "approved",
            "Owner explicitly approved the deployment plan. Enqueuing job in Redis.",
        )
    )

    job.status = "queued"
    job.approved_at = now
    job.logs = logs
    db.commit()
    db.refresh(job)

    redis_job_id = create_job(
        {
            "task": "deploy_architecture",
            "deployment_job_id": job.id,
            "simulate_failure": bool(payload.simulate_failure),
        }
    )

    logger.info(
        "Approved and queued deployment job",
        extra={"deployment_id": job.id, "redis_job_id": redis_job_id},
    )
    return _serialize_deployment(job)


@router.post("/{job_id}/reject", response_model=DeploymentJobResponse)
def reject_deployment_request(
    job_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    job = _get_authorized_deployment(job_id, db, current_user)

    if job.status != "pending_approval":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only pending_approval deployments can be rejected (current: '{job.status}').",
        )

    logs = list(job.logs or [])
    logs.append(
        make_log_entry("WARN", "rejected", "Deployment plan rejected by owner before execution.")
    )
    job.status = "rejected"
    job.completed_at = datetime.now(timezone.utc)
    job.logs = logs
    db.commit()
    db.refresh(job)
    return _serialize_deployment(job)


@router.post("/{job_id}/cancel", response_model=DeploymentJobResponse)
def cancel_deployment_request(
    job_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    job = _get_authorized_deployment(job_id, db, current_user)

    if job.status not in {"pending_approval", "queued"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot cancel deployment in status '{job.status}'.",
        )

    logs = list(job.logs or [])
    logs.append(
        make_log_entry("WARN", "cancelled", "Deployment job cancelled by owner prior to execution.")
    )
    job.status = "cancelled"
    job.completed_at = datetime.now(timezone.utc)
    job.logs = logs
    db.commit()
    db.refresh(job)
    return _serialize_deployment(job)


@router.post("/{job_id}/retry", response_model=DeploymentJobResponse)
def retry_failed_deployment(
    job_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    job = _get_authorized_deployment(job_id, db, current_user)

    if job.status not in {"failed", "cancelled"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only failed or cancelled deployments can be retried (current: '{job.status}').",
        )

    logs = list(job.logs or [])
    logs.append(
        make_log_entry("INFO", "retried", "Owner triggered deployment retry. Re-queuing job in Redis.")
    )
    job.status = "queued"
    job.error_message = None
    job.started_at = None
    job.completed_at = None
    job.approved_at = job.approved_at or datetime.now(timezone.utc)
    job.logs = logs
    db.commit()
    db.refresh(job)

    create_job(
        {
            "task": "deploy_architecture",
            "deployment_job_id": job.id,
            "simulate_failure": False,
        }
    )
    return _serialize_deployment(job)


@router.get("", response_model=List[DeploymentJobResponse])
def list_deployments(
    design_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    query = db.query(DeploymentJob)
    if current_user and current_user.get("user_id") is not None:
        uid = current_user["user_id"]
        query = query.filter(
            (DeploymentJob.owner_id == uid) | (DeploymentJob.owner_id.is_(None))
        )
    else:
        query = query.filter(DeploymentJob.owner_id.is_(None))

    if design_id is not None:
        query = query.filter(DeploymentJob.design_id == design_id)

    jobs = query.order_by(DeploymentJob.created_at.desc(), DeploymentJob.id.desc()).limit(30).all()
    return [_serialize_deployment(j) for j in jobs]


@router.get("/{job_id}", response_model=DeploymentJobResponse)
def get_deployment_status(
    job_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    job = _get_authorized_deployment(job_id, db, current_user)
    return _serialize_deployment(job)
