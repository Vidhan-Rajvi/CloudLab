from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.models import InfrastructureDesign
from app.routers.designs import _check_design_access, get_optional_user
from app.simulation.engine import simulation_store
from app.simulation.models import (
    SimulationActionRequest,
    SimulationStartRequest,
    WhatIfCompareRequest,
)
from app.utils.logger import get_logger
from config.session import get_db

logger = get_logger("cloudlab.simulations")

router = APIRouter(
    prefix="/simulations",
    tags=["Infrastructure Simulation Engine"],
)


def _resolve_topology(
    design_id: Optional[int],
    design_name: str,
    nodes: list,
    edges: list,
    db: Session,
    current_user: Optional[dict],
):
    if nodes:
        return design_name, nodes, edges

    if design_id is not None:
        design = db.query(InfrastructureDesign).filter(InfrastructureDesign.id == design_id).first()
        if not design:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Infrastructure design {design_id} not found.",
            )
        _check_design_access(design, current_user)
        return design.name, design.nodes or [], design.edges or []

    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail="Architecture canvas is empty. Add resources or load a saved design before simulating.",
    )


@router.post("/start", status_code=status.HTTP_201_CREATED)
def start_simulation(
    payload: SimulationStartRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    resolved_name, resolved_nodes, resolved_edges = _resolve_topology(
        payload.design_id,
        payload.design_name,
        payload.nodes,
        payload.edges,
        db,
        current_user,
    )
    try:
        session = simulation_store.start_session(
            design_id=payload.design_id,
            design_name=resolved_name,
            nodes=resolved_nodes,
            edges=resolved_edges,
            mode=payload.mode,
            source_node_id=payload.source_node_id,
            target_node_id=payload.target_node_id,
            state_overrides=payload.state_overrides,
            disabled_edge_ids=payload.disabled_edge_ids,
            scenario_name=payload.scenario_name,
        )
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(err)) from err

    logger.info("Started simulation session", extra={"simulation_id": session["simulation_id"]})
    return session


@router.get("/{simulation_id}")
def get_simulation(simulation_id: str):
    session = simulation_store.get_session(simulation_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Simulation '{simulation_id}' not found.",
        )
    return session


@router.post("/{simulation_id}/actions")
def control_simulation(simulation_id: str, payload: SimulationActionRequest):
    try:
        return simulation_store.apply_action(
            simulation_id,
            action=payload.action,
            node_id=payload.node_id,
            edge_id=payload.edge_id,
            target_state=payload.target_state,
            source_node_id=payload.source_node_id,
            target_node_id=payload.target_node_id,
        )
    except KeyError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err)) from err
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(err)) from err


@router.post("/what-if/compare")
def compare_what_if_scenario(
    payload: WhatIfCompareRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    resolved_name, resolved_nodes, resolved_edges = _resolve_topology(
        payload.design_id,
        payload.design_name,
        payload.nodes,
        payload.edges,
        db,
        current_user,
    )
    try:
        return simulation_store.compare_what_if(
            design_id=payload.design_id,
            design_name=resolved_name,
            nodes=resolved_nodes,
            edges=resolved_edges,
            scenario_name=payload.scenario_name,
            state_overrides=payload.state_overrides,
            disabled_edge_ids=payload.disabled_edge_ids,
            source_node_id=payload.source_node_id,
            target_node_id=payload.target_node_id,
        )
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(err)) from err
