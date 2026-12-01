import pytest
from app.analysis.engine import InfrastructureAnalysisEngine


def test_analysis_rejects_empty_architecture():
    engine = InfrastructureAnalysisEngine()
    with pytest.raises(ValueError, match="empty architecture"):
        engine.run_analysis(
            design_id=None,
            design_name="Empty Test",
            nodes=[],
            edges=[],
            include_ai=False,
        )


def test_analysis_returns_structured_report():
    engine = InfrastructureAnalysisEngine()
    nodes = [
        {
            "id": "internet-1",
            "data": {
                "label": "Internet Gateway",
                "category": "NETWORKING",
            },
        },
        {
            "id": "server-1",
            "data": {
                "label": "Application Server",
                "category": "COMPUTE",
            },
        },
    ]
    edges = [
        {
            "id": "edge-1",
            "source": "internet-1",
            "target": "server-1",
        }
    ]
    result = engine.run_analysis(
        design_id=None,
        design_name="CI Test Architecture",
        nodes=nodes,
        edges=edges,
        include_ai=False,
    )
    assert result["analysis_id"].startswith("anl-")
    assert 0 <= result["readiness_score"] <= 100
    assert result["readiness_grade"] in {"PRODUCTION_READY", "NEEDS_HARDENING", "AT_RISK"}
    assert "findings" in result
    assert "cost_estimate" in result
    assert result["ai_recommendations"]["mode"] == "deterministic_synthesis"
