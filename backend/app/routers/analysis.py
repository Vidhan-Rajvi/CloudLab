from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.analysis.engine import analysis_engine
from app.analysis.models import AnalysisRunRequest, WhatIfImprovementRequest
from app.models import InfrastructureDesign
from app.routers.designs import _check_design_access, get_optional_user
from app.utils.logger import get_logger
from config.session import get_db

logger = get_logger("cloudlab.analysis")

router = APIRouter(
    prefix="/analysis",
    tags=["AI Infrastructure Analysis"],
)


def _resolve_architecture_safely(
    design_id: Optional[int],
    design_name: str,
    nodes: list,
    edges: list,
    db: Session,
    current_user: Optional[dict],
):
    # Enforce design ownership check whenever a saved design_id is referenced
    if design_id is not None:
        design = db.query(InfrastructureDesign).filter(InfrastructureDesign.id == design_id).first()
        if not design:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Infrastructure design {design_id} not found.",
            )
        _check_design_access(design, current_user)
        if not nodes:
            return design.name, design.nodes or [], design.edges or []
        return design_name or design.name, nodes, edges

    if nodes:
        return design_name, nodes, edges

    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail="Architecture canvas is empty. Add resources or load a saved design before analyzing.",
    )


@router.post("/run")
def run_infrastructure_analysis(
    payload: AnalysisRunRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    resolved_name, resolved_nodes, resolved_edges = _resolve_architecture_safely(
        payload.design_id,
        payload.design_name,
        payload.nodes,
        payload.edges,
        db,
        current_user,
    )
    try:
        report = analysis_engine.run_analysis(
            design_id=payload.design_id,
            design_name=resolved_name,
            nodes=resolved_nodes,
            edges=resolved_edges,
            simulation_id=payload.simulation_id,
            simulation_evaluation=payload.simulation_evaluation,
            target_region=payload.target_region,
            include_ai=payload.include_ai,
        )
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(err)) from err

    logger.info(
        "Completed infrastructure analysis",
        extra={"analysis_id": report["analysis_id"], "readiness_score": report["readiness_score"]},
    )
    return report


@router.post("/what-if/compare")
def compare_proposed_improvement(
    payload: WhatIfImprovementRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    resolved_name, resolved_nodes, resolved_edges = _resolve_architecture_safely(
        payload.design_id,
        payload.design_name,
        payload.nodes,
        payload.edges,
        db,
        current_user,
    )
    try:
        return analysis_engine.compare_with_proposed_improvement(
            design_id=payload.design_id,
            design_name=resolved_name,
            nodes=resolved_nodes,
            edges=resolved_edges,
            improvement_id=payload.improvement_id,
            target_region=payload.target_region,
        )
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(err)) from err
