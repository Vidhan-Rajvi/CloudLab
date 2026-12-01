from app.simulation.engine import evaluate_architecture_simulation


def sample_architecture():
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
    return nodes, edges


def test_connected_architecture_is_healthy():
    nodes, edges = sample_architecture()
    result = evaluate_architecture_simulation(nodes=nodes, edges=edges)
    assert result["overall_health"] == "HEALTHY"
    assert len(result["resource_states"]) == 2
    assert len(result["edge_results"]) == 1


def test_failed_resource_degrades_architecture():
    nodes, edges = sample_architecture()
    result = evaluate_architecture_simulation(
        nodes=nodes,
        edges=edges,
        state_overrides={"server-1": "FAILED"},
    )
    assert result["overall_health"] in {"DEGRADED", "FAILED"}


def test_disconnected_edge_is_not_healthy():
    nodes, edges = sample_architecture()
    result = evaluate_architecture_simulation(
        nodes=nodes,
        edges=edges,
        disabled_edge_ids=["edge-1"],
    )
    assert result["overall_health"] == "DEGRADED"
