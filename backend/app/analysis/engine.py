import copy
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.analysis.ai_service import AIRecommendationService
from app.analysis.detectors import (
    analyze_architecture_topology,
    analyze_performance_and_scalability,
    analyze_security_and_reliability,
    analyze_simulation_outcome,
    build_proposed_improvement_draft,
    estimate_infrastructure_cost,
)
from app.simulation.engine import evaluate_architecture_simulation, simulation_store

SEVERITY_PENALTIES = {
    "critical": 22,
    "high": 12,
    "medium": 6,
    "low": 2,
    "info": 0,
}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _compute_readiness_score(findings: List[Dict[str, Any]], sim_health: str) -> int:
    score = 100
    for f in findings:
        score -= SEVERITY_PENALTIES.get(str(f.get("severity") or "low").lower(), 3)
    if sim_health == "FAILED":
        score -= 25
    elif sim_health == "DEGRADED":
        score -= 10
    return max(0, min(100, score))


class InfrastructureAnalysisEngine:
    """Orchestrates deterministic architecture/simulation/security/cost checks and AI guidance."""

    def __init__(self) -> None:
        self.ai_service = AIRecommendationService()

    def run_analysis(
        self,
        *,
        design_id: Optional[int],
        design_name: str,
        nodes: List[Dict[str, Any]],
        edges: List[Dict[str, Any]],
        simulation_id: Optional[str] = None,
        simulation_evaluation: Optional[Dict[str, Any]] = None,
        target_region: str = "us-east-1",
        include_ai: bool = True,
    ) -> Dict[str, Any]:
        if not nodes:
            raise ValueError("Cannot analyze an empty architecture canvas. Add resources or load a design first.")

        start_perf = time.perf_counter()
        copied_nodes = copy.deepcopy(nodes)
        copied_edges = copy.deepcopy(edges)

        # Resolve simulation context safely (never fails if in-memory session expired)
        resolved_sim_eval = simulation_evaluation
        session_missing = False
        if resolved_sim_eval is None and simulation_id:
            session = simulation_store.get_session(simulation_id)
            if session and session.get("evaluation"):
                resolved_sim_eval = session["evaluation"]
            else:
                session_missing = True

        topology = analyze_architecture_topology(copied_nodes, copied_edges)
        simulation = analyze_simulation_outcome(
            copied_nodes,
            copied_edges,
            simulation_evaluation=resolved_sim_eval,
            session_missing=session_missing,
        )
        sec_rel_findings = analyze_security_and_reliability(copied_nodes, copied_edges)
        perf_findings = analyze_performance_and_scalability(copied_nodes, copied_edges)
        cost_estimate = estimate_infrastructure_cost(copied_nodes, target_region=target_region)

        all_findings: List[Dict[str, Any]] = (
            topology["findings"]
            + simulation["findings"]
            + sec_rel_findings
            + perf_findings
        )

        readiness_score = _compute_readiness_score(all_findings, simulation["overall_health"])
        if readiness_score >= 85:
            grade = "PRODUCTION_READY"
        elif readiness_score >= 65:
            grade = "NEEDS_HARDENING"
        else:
            grade = "AT_RISK"

        ai_guidance = self.ai_service.generate_recommendations(
            design_name=design_name,
            topology=topology,
            simulation=simulation,
            findings=all_findings,
            cost_estimate=cost_estimate,
            include_ai=include_ai,
        )

        severity_counts = {
            "critical": sum(1 for f in all_findings if f.get("severity") == "critical"),
            "high": sum(1 for f in all_findings if f.get("severity") == "high"),
            "medium": sum(1 for f in all_findings if f.get("severity") == "medium"),
            "low": sum(1 for f in all_findings if f.get("severity") == "low"),
        }

        elapsed_ms = round((time.perf_counter() - start_perf) * 1000, 2)

        return {
            "analysis_id": f"anl-{uuid.uuid4().hex[:10]}",
            "analyzed_at": _now_iso(),
            "design_id": design_id,
            "design_name": design_name,
            "readiness_score": readiness_score,
            "readiness_grade": grade,
            "severity_counts": severity_counts,
            "total_findings": len(all_findings),
            "topology": topology,
            "simulation": simulation,
            "findings": all_findings,
            "cost_estimate": cost_estimate,
            "ai_recommendations": ai_guidance,
            "execution_time_ms": elapsed_ms,
        }

    def compare_with_proposed_improvement(
        self,
        *,
        design_id: Optional[int],
        design_name: str,
        nodes: List[Dict[str, Any]],
        edges: List[Dict[str, Any]],
        improvement_id: str = "auto_ha_hardening",
        target_region: str = "us-east-1",
    ) -> Dict[str, Any]:
        if not nodes:
            raise ValueError("Cannot run What-If improvement comparison on an empty architecture.")

        original_nodes = copy.deepcopy(nodes)
        original_edges = copy.deepcopy(edges)

        baseline_report = self.run_analysis(
            design_id=design_id,
            design_name=design_name,
            nodes=original_nodes,
            edges=original_edges,
            target_region=target_region,
            include_ai=False,
        )

        title, change_summary, proposed_nodes, proposed_edges = build_proposed_improvement_draft(
            original_nodes,
            original_edges,
            improvement_id=improvement_id,
        )

        proposed_report = self.run_analysis(
            design_id=design_id,
            design_name=f"{design_name} (Proposed)",
            nodes=proposed_nodes,
            edges=proposed_edges,
            target_region=target_region,
            include_ai=False,
        )

        # Also evaluate single-compute failure resilience via Phase 10 simulation engine
        orig_computes = [n for n in original_nodes if str((n.get("data") or {}).get("category") or "").upper() == "COMPUTE"]
        prop_computes = [n for n in proposed_nodes if str((n.get("data") or {}).get("category") or "").upper() == "COMPUTE"]

        orig_failover_sim = evaluate_architecture_simulation(
            nodes=original_nodes,
            edges=original_edges,
            state_overrides={str(orig_computes[0]["id"]): "FAILED"} if orig_computes else {},
        )
        prop_failover_sim = evaluate_architecture_simulation(
            nodes=proposed_nodes,
            edges=proposed_edges,
            state_overrides={str(prop_computes[0]["id"]): "FAILED"} if prop_computes else {},
        )

        cost_delta = round(
            proposed_report["cost_estimate"]["estimated_monthly_total_usd"]
- baseline_report["cost_estimate"]["estimated_monthly_total_usd"],
            2,
        )

        return {
            "comparison_id": f"cmp-{uuid.uuid4().hex[:8]}",
            "compared_at": _now_iso(),
            "design_id": design_id,
            "design_name": design_name,
            "proposed_title": title,
            "change_summary": change_summary,
            "baseline": {
                "readiness_score": baseline_report["readiness_score"],
                "readiness_grade": baseline_report["readiness_grade"],
                "total_findings": baseline_report["total_findings"],
                "node_count": len(original_nodes),
                "edge_count": len(original_edges),
                "estimated_monthly_usd": baseline_report["cost_estimate"]["estimated_monthly_total_usd"],
                "single_compute_outage_health": orig_failover_sim["overall_health"],
            },
            "proposed": {
                "readiness_score": proposed_report["readiness_score"],
                "readiness_grade": proposed_report["readiness_grade"],
                "total_findings": proposed_report["total_findings"],
                "node_count": len(proposed_nodes),
                "edge_count": len(proposed_edges),
                "estimated_monthly_usd": proposed_report["cost_estimate"]["estimated_monthly_total_usd"],
                "single_compute_outage_health": prop_failover_sim["overall_health"],
            },
            "delta": {
                "score_change": proposed_report["readiness_score"] - baseline_report["readiness_score"],
                "findings_resolved": max(0, baseline_report["total_findings"] - proposed_report["total_findings"]),
                "monthly_cost_delta_usd": cost_delta,
                "nodes_added": len(proposed_nodes) - len(original_nodes),
                "edges_added": len(proposed_edges) - len(original_edges),
            },
            "proposed_draft": {
                "name": f"{design_name} (HA Hardened Draft)",
                "nodes": proposed_nodes,
                "edges": proposed_edges,
            },
        }


analysis_engine = InfrastructureAnalysisEngine()
