from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class AnalysisRunRequest(BaseModel):
    design_id: Optional[int] = None
    design_name: str = Field(default="Untitled Architecture", max_length=120)
    nodes: List[Dict[str, Any]] = Field(default_factory=list)
    edges: List[Dict[str, Any]] = Field(default_factory=list)
    simulation_id: Optional[str] = None
    simulation_evaluation: Optional[Dict[str, Any]] = None
    target_region: str = Field(default="us-east-1", max_length=64)
    include_ai: bool = Field(default=True)


class WhatIfImprovementRequest(BaseModel):
    design_id: Optional[int] = None
    design_name: str = Field(default="Untitled Architecture", max_length=120)
    nodes: List[Dict[str, Any]] = Field(default_factory=list)
    edges: List[Dict[str, Any]] = Field(default_factory=list)
    improvement_id: str = Field(default="auto_ha_hardening", max_length=80)
    target_region: str = Field(default="us-east-1", max_length=64)
