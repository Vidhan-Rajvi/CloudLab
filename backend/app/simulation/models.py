from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SimulationStartRequest(BaseModel):
    design_id: Optional[int] = None
    design_name: str = Field(default="Untitled Architecture", max_length=120)
    nodes: List[Dict[str, Any]] = Field(default_factory=list)
    edges: List[Dict[str, Any]] = Field(default_factory=list)
    mode: str = Field(default="full", pattern="^(full|connectivity|traffic|what_if)$")
    source_node_id: Optional[str] = None
    target_node_id: Optional[str] = None
    state_overrides: Dict[str, str] = Field(default_factory=dict)
    disabled_edge_ids: List[str] = Field(default_factory=list)
    scenario_name: Optional[str] = Field(default=None, max_length=120)


class SimulationActionRequest(BaseModel):
    action: str = Field(
        ...,
        pattern="^(pause|resume|stop|complete|fail_node|recover_node|disconnect_edge|reconnect_edge|trace_traffic)$",
    )
    node_id: Optional[str] = None
    edge_id: Optional[str] = None
    target_state: Optional[str] = None
    source_node_id: Optional[str] = None
    target_node_id: Optional[str] = None


class WhatIfCompareRequest(BaseModel):
    design_id: Optional[int] = None
    design_name: str = Field(default="Untitled Architecture", max_length=120)
    nodes: List[Dict[str, Any]] = Field(default_factory=list)
    edges: List[Dict[str, Any]] = Field(default_factory=list)
    scenario_name: str = Field(default="What-If Failure Scenario", min_length=1, max_length=120)
    state_overrides: Dict[str, str] = Field(default_factory=dict)
    disabled_edge_ids: List[str] = Field(default_factory=list)
    source_node_id: Optional[str] = None
    target_node_id: Optional[str] = None
