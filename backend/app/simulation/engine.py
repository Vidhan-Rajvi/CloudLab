import copy
import time
import uuid
from collections import deque
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from app.simulation.state import (
    HEALTHY_RESOURCE_STATES,
    OverallArchitectureHealth,
    SimulatedResourceState,
    SimulationLifecycleState,
    STORAGE_CATEGORIES,
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _log(level: str, event: str, message: str) -> Dict[str, str]:
    return {
        "timestamp": _now_iso(),
        "level": level,
        "event": event,
        "message": message,
    }


def _default_resource_state(node: Dict[str, Any]) -> str:
    category = str((node.get("data") or {}).get("category") or "").upper()
    if category in STORAGE_CATEGORIES:
        return SimulatedResourceState.AVAILABLE.value
    return SimulatedResourceState.RUNNING.value


def _node_label(node: Dict[str, Any]) -> str:
    data = node.get("data") or {}
    return str(data.get("label") or node.get("id") or "Resource")


def _node_category(node: Dict[str, Any]) -> str:
    data = node.get("data") or {}
    return str(data.get("category") or "COMPUTE").upper()


def _find_shortest_path(
    adjacency: Dict[str, List[Tuple[str, str]]],
    source_id: str,
    target_id: str,
) -> Optional[List[Tuple[str, Optional[str]]]]:
    if source_id == target_id:
        return [(source_id, None)]

    visited = {source_id}
    queue = deque([[(source_id, None)]])

    while queue:
        path = queue.popleft()
        current_node = path[-1][0]
        for neighbor_id, edge_id in adjacency.get(current_node, []):
            if neighbor_id in visited:
                continue
            next_path = path + [(neighbor_id, edge_id)]
            if neighbor_id == target_id:
                return next_path
            visited.add(neighbor_id)
            queue.append(next_path)

    return None


def evaluate_architecture_simulation(
    *,
    nodes: List[Dict[str, Any]],
    edges: List[Dict[str, Any]],
    state_overrides: Optional[Dict[str, str]] = None,
    disabled_edge_ids: Optional[List[str]] = None,
    source_node_id: Optional[str] = None,
    target_node_id: Optional[str] = None,
) -> Dict[str, Any]:
    start_perf = time.perf_counter()
    overrides = dict(state_overrides or {})
    disabled_edges = set(disabled_edge_ids or [])

    node_map: Dict[str, Dict[str, Any]] = {str(n["id"]): n for n in nodes if "id" in n}
    resource_states: Dict[str, Dict[str, Any]] = {}

    # 1. Assign base or overridden operational state to every resource
    for nid, node in node_map.items():
        base_state = _default_resource_state(node)
        requested_state = overrides.get(nid, base_state)
        if requested_state not in {s.value for s in SimulatedResourceState}:
            requested_state = base_state
        resource_states[nid] = {
            "node_id": nid,
            "label": _node_label(node),
            "category": _node_category(node),
            "state": requested_state,
            "healthy": requested_state in HEALTHY_RESOURCE_STATES,
            "overridden": nid in overrides,
        }

    # 2. Evaluate edges and build active adjacency graph
    edge_results: List[Dict[str, Any]] = []
    active_adj: Dict[str, List[Tuple[str, str]]] = {nid: [] for nid in node_map}
    any_adj: Dict[str, List[Tuple[str, str]]] = {nid: [] for nid in node_map}

    for edge in edges:
        eid = str(edge.get("id") or "")
        src = str(edge.get("source") or "")
        tgt = str(edge.get("target") or "")
        src_info = resource_states.get(src)
        tgt_info = resource_states.get(tgt)

        if not src_info or not tgt_info:
            edge_results.append(
                {
                    "edge_id": eid,
                    "source": src,
                    "target": tgt,
                    "source_label": src_info["label"] if src_info else src,
                    "target_label": tgt_info["label"] if tgt_info else tgt,
                    "status": "INVALID_ENDPOINT",
                    "reason": "One or both connection endpoints do not exist.",
                }
            )
            continue

        any_adj[src].append((tgt, eid))
        any_adj[tgt].append((src, eid))

        if eid in disabled_edges:
            edge_results.append(
                {
                    "edge_id": eid,
                    "source": src,
                    "target": tgt,
                    "source_label": src_info["label"],
                    "target_label": tgt_info["label"],
                    "status": "DISCONNECTED",
                    "reason": "Connection manually disconnected in simulation.",
                }
            )
            continue

        if not src_info["healthy"] or not tgt_info["healthy"]:
            failed_name = src_info["label"] if not src_info["healthy"] else tgt_info["label"]
            failed_state = src_info["state"] if not src_info["healthy"] else tgt_info["state"]
            edge_results.append(
                {
                    "edge_id": eid,
                    "source": src,
                    "target": tgt,
                    "source_label": src_info["label"],
                    "target_label": tgt_info["label"],
                    "status": "FAILED",
                    "reason": f"Endpoint '{failed_name}' is {failed_state}.",
                }
            )
            continue

        active_adj[src].append((tgt, eid))
        active_adj[tgt].append((src, eid))
        edge_results.append(
            {
                "edge_id": eid,
                "source": src,
                "target": tgt,
                "source_label": src_info["label"],
                "target_label": tgt_info["label"],
                "status": "CONNECTED",
                "reason": "Active communication path verified.",
            }
        )

    # 3. Mark isolated/unreachable healthy nodes when multi-node topology exists
    unreachable_nodes: List[str] = []
    if len(node_map) > 1:
        healthy_ids = [nid for nid, info in resource_states.items() if info["healthy"]]
        if healthy_ids:
            entry_candidates = [
                nid
                for nid in healthy_ids
                if any(
                    k in _node_label(node_map[nid]).lower()
                    for k in ("internet", "gateway", "cdn", "load balancer", "cloud")
                )
            ]
            root_id = entry_candidates[0] if entry_candidates else healthy_ids[0]
            reachable = {root_id}
            q = deque([root_id])
            while q:
                curr = q.popleft()
                for nxt, _ in active_adj.get(curr, []):
                    if nxt not in reachable:
                        reachable.add(nxt)
                        q.append(nxt)

            for nid in healthy_ids:
                if nid not in reachable:
                    unreachable_nodes.append(nid)
                    if nid not in overrides:
                        resource_states[nid]["state"] = SimulatedResourceState.UNREACHABLE.value
                        resource_states[nid]["healthy"] = False

    # 4. Traffic & data path trace (10.4)
    traffic_trace: Optional[Dict[str, Any]] = None
    if source_node_id or target_node_id:
        if not source_node_id or not target_node_id:
            traffic_trace = {
                "status": "INVALID",
                "source_node_id": source_node_id,
                "target_node_id": target_node_id,
                "hops": [],
                "edge_ids": [],
                "node_ids": [],
                "reason": "Both source and destination resources must be selected for traffic simulation.",
            }
        elif source_node_id not in node_map or target_node_id not in node_map:
            traffic_trace = {
                "status": "INVALID",
                "source_node_id": source_node_id,
                "target_node_id": target_node_id,
                "hops": [],
                "edge_ids": [],
                "node_ids": [],
                "reason": "Selected source or destination resource was not found on the canvas.",
            }
        else:
            src_state = resource_states[source_node_id]
            tgt_state = resource_states[target_node_id]
            if not src_state["healthy"]:
                traffic_trace = {
                    "status": "FAILED",
                    "source_node_id": source_node_id,
                    "target_node_id": target_node_id,
                    "hops": [],
                    "edge_ids": [],
                    "node_ids": [source_node_id],
                    "reason": f"Source resource '{src_state['label']}' is {src_state['state']}.",
                }
            elif not tgt_state["healthy"]:
                traffic_trace = {
                    "status": "FAILED",
                    "source_node_id": source_node_id,
                    "target_node_id": target_node_id,
                    "hops": [],
                    "edge_ids": [],
                    "node_ids": [source_node_id, target_node_id],
                    "reason": f"Destination resource '{tgt_state['label']}' is {tgt_state['state']}.",
                }
            else:
                active_path = _find_shortest_path(active_adj, source_node_id, target_node_id)
                if active_path:
                    hops = []
                    path_node_ids = [nid for nid, _ in active_path]
                    path_edge_ids = [eid for _, eid in active_path if eid]
                    for idx in range(len(active_path) - 1):
                        from_id = active_path[idx][0]
                        to_id, hop_edge_id = active_path[idx + 1]
                        hops.append(
                            {
                                "step": idx + 1,
                                "from_id": from_id,
                                "from_label": resource_states[from_id]["label"],
                                "to_id": to_id,
                                "to_label": resource_states[to_id]["label"],
                                "edge_id": hop_edge_id,
                                "status": "DELIVERED",
                            }
                        )
                    traffic_trace = {
                        "status": "SUCCESS",
                        "source_node_id": source_node_id,
                        "target_node_id": target_node_id,
                        "hops": hops,
                        "edge_ids": path_edge_ids,
                        "node_ids": path_node_ids,
                        "reason": f"Simulated request delivered across {len(hops)} hop(s).",
                    }
                else:
                    structural_path = _find_shortest_path(any_adj, source_node_id, target_node_id)
                    reason = (
                        "Path blocked by an intermediate failed resource or disconnected link."
                        if structural_path
                        else "No network connection path exists between source and destination."
                    )
                    traffic_trace = {
                        "status": "FAILED",
                        "source_node_id": source_node_id,
                        "target_node_id": target_node_id,
                        "hops": [],
                        "edge_ids": [],
                        "node_ids": [source_node_id, target_node_id],
                        "reason": reason,
                    }

    # 5. Compute analytics & overall health
    total_resources = len(resource_states)
    healthy_count = sum(1 for r in resource_states.values() if r["healthy"])
    failed_count = total_resources - healthy_count
    connected_edges = sum(1 for e in edge_results if e["status"] == "CONNECTED")
    failed_edges = len(edge_results) - connected_edges

    if total_resources == 0 or healthy_count == 0:
        overall_health = OverallArchitectureHealth.FAILED.value
    elif failed_count > 0 or failed_edges > 0 or (traffic_trace and traffic_trace["status"] != "SUCCESS"):
        overall_health = OverallArchitectureHealth.DEGRADED.value
    else:
        overall_health = OverallArchitectureHealth.HEALTHY.value

    elapsed_ms = round((time.perf_counter() - start_perf) * 1000, 2)

    if overall_health == OverallArchitectureHealth.HEALTHY.value:
        summary = f"All {total_resources} resource(s) and {connected_edges} connection(s) are healthy and reachable."
    elif overall_health == OverallArchitectureHealth.DEGRADED.value:
        summary = (
            f"Architecture degraded: {failed_count} unavailable/unreachable resource(s) "
            f"and {failed_edges} broken/disconnected link(s) detected."
        )
    else:
        summary = "Simulation failed: no healthy operational resources available."

    return {
        "overall_health": overall_health,
        "summary": summary,
        "resource_states": list(resource_states.values()),
        "edge_results": edge_results,
        "unreachable_node_ids": unreachable_nodes,
        "traffic_trace": traffic_trace,
        "analytics": {
            "total_resources": total_resources,
            "connected_resources": healthy_count,
            "failed_resources": failed_count,
            "total_connections": len(edge_results),
            "successful_connections": connected_edges,
            "failed_connections": failed_edges,
            "execution_time_ms": elapsed_ms,
        },
    }


class SimulationSessionStore:
    """In-memory isolated store for active simulation sessions (never mutates saved DB designs)."""

    def __init__(self) -> None:
        self._sessions: Dict[str, Dict[str, Any]] = {}

    def start_session(
        self,
        *,
        design_id: Optional[int],
        design_name: str,
        nodes: List[Dict[str, Any]],
        edges: List[Dict[str, Any]],
        mode: str = "full",
        source_node_id: Optional[str] = None,
        target_node_id: Optional[str] = None,
        state_overrides: Optional[Dict[str, str]] = None,
        disabled_edge_ids: Optional[List[str]] = None,
        scenario_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not nodes:
            raise ValueError("Cannot start simulation on an empty architecture canvas.")

        sim_id = f"sim-{uuid.uuid4().hex[:10]}"
        copied_nodes = copy.deepcopy(nodes)
        copied_edges = copy.deepcopy(edges)
        overrides = dict(state_overrides or {})
        disabled_edges = list(disabled_edge_ids or [])

        logs = [
            _log("INFO", "preparing", f"Created isolated copy of '{design_name}' ({len(copied_nodes)} nodes, {len(copied_edges)} edges)."),
            _log("INFO", "running", f"Executing {mode} simulation engine..."),
        ]

        evaluation = evaluate_architecture_simulation(
            nodes=copied_nodes,
            edges=copied_edges,
            state_overrides=overrides,
            disabled_edge_ids=disabled_edges,
            source_node_id=source_node_id,
            target_node_id=target_node_id,
        )

        logs.append(_log("INFO", "evaluated", evaluation["summary"]))

        session = {
            "simulation_id": sim_id,
            "design_id": design_id,
            "design_name": design_name,
            "scenario_name": scenario_name or "Baseline Architecture Run",
            "mode": mode,
            "lifecycle_state": SimulationLifecycleState.RUNNING.value,
            "started_at": _now_iso(),
            "paused_at": None,
            "completed_at": None,
            "nodes": copied_nodes,
            "edges": copied_edges,
            "state_overrides": overrides,
            "disabled_edge_ids": disabled_edges,
            "source_node_id": source_node_id,
            "target_node_id": target_node_id,
            "evaluation": evaluation,
            "logs": logs,
        }
        self._sessions[sim_id] = session
        return self._public_view(session)

    def get_session(self, simulation_id: str) -> Optional[Dict[str, Any]]:
        session = self._sessions.get(simulation_id)
        return self._public_view(session) if session else None

    def apply_action(
        self,
        simulation_id: str,
        *,
        action: str,
        node_id: Optional[str] = None,
        edge_id: Optional[str] = None,
        target_state: Optional[str] = None,
        source_node_id: Optional[str] = None,
        target_node_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        session = self._sessions.get(simulation_id)
        if not session:
            raise KeyError(f"Simulation session '{simulation_id}' not found.")

        current_state = session["lifecycle_state"]
        if current_state in {
            SimulationLifecycleState.COMPLETED.value,
            SimulationLifecycleState.CANCELLED.value,
            SimulationLifecycleState.FAILED.value,
        } and action not in {"complete"}:
            raise ValueError(f"Cannot perform '{action}' when simulation is '{current_state}'.")

        if action == "pause":
            session["lifecycle_state"] = SimulationLifecycleState.PAUSED.value
            session["paused_at"] = _now_iso()
            session["logs"].append(_log("WARN", "paused", "Simulation paused by user."))
            return self._public_view(session)

        if action == "resume":
            session["lifecycle_state"] = SimulationLifecycleState.RUNNING.value
            session["paused_at"] = None
            session["logs"].append(_log("INFO", "resumed", "Simulation resumed by user."))
            return self._public_view(session)

        if action == "stop":
            session["lifecycle_state"] = SimulationLifecycleState.CANCELLED.value
            session["completed_at"] = _now_iso()
            session["logs"].append(_log("WARN", "stopped", "Simulation stopped by user."))
            return self._public_view(session)

        if action == "complete":
            session["lifecycle_state"] = SimulationLifecycleState.COMPLETED.value
            session["completed_at"] = _now_iso()
            session["logs"].append(_log("INFO", "completed", "Simulation finalized and report generated."))
            return self._public_view(session)

        if action == "fail_node":
            if not node_id:
                raise ValueError("node_id is required for fail_node.")
            chosen_state = target_state or SimulatedResourceState.FAILED.value
            session["state_overrides"][node_id] = chosen_state
            session["logs"].append(
                _log("ERROR", "failure_injected", f"Simulated resource '{node_id}' transitioned to {chosen_state}.")
            )

        elif action == "recover_node":
            if not node_id:
                raise ValueError("node_id is required for recover_node.")
            session["state_overrides"].pop(node_id, None)
            session["logs"].append(
                _log("INFO", "resource_recovered", f"Simulated resource '{node_id}' recovered to operational state.")
            )

        elif action == "disconnect_edge":
            if not edge_id:
                raise ValueError("edge_id is required for disconnect_edge.")
            if edge_id not in session["disabled_edge_ids"]:
                session["disabled_edge_ids"].append(edge_id)
            session["logs"].append(
                _log("WARN", "link_disconnected", f"Simulated link '{edge_id}' disconnected.")
            )

        elif action == "reconnect_edge":
            if not edge_id:
                raise ValueError("edge_id is required for reconnect_edge.")
            session["disabled_edge_ids"] = [e for e in session["disabled_edge_ids"] if e != edge_id]
            session["logs"].append(
                _log("INFO", "link_reconnected", f"Simulated link '{edge_id}' reconnected.")
            )

        elif action == "trace_traffic":
            session["source_node_id"] = source_node_id
            session["target_node_id"] = target_node_id
            session["logs"].append(
                _log(
                    "INFO",
                    "traffic_trace",
                    f"Simulated traffic trace requested from '{source_node_id}' to '{target_node_id}'.",
                )
            )

        session["evaluation"] = evaluate_architecture_simulation(
            nodes=session["nodes"],
            edges=session["edges"],
            state_overrides=session["state_overrides"],
            disabled_edge_ids=session["disabled_edge_ids"],
            source_node_id=session["source_node_id"],
            target_node_id=session["target_node_id"],
        )
        session["logs"].append(_log("INFO", "recalculated", session["evaluation"]["summary"]))
        return self._public_view(session)

    def compare_what_if(
        self,
        *,
        design_id: Optional[int],
        design_name: str,
        nodes: List[Dict[str, Any]],
        edges: List[Dict[str, Any]],
        scenario_name: str,
        state_overrides: Dict[str, str],
        disabled_edge_ids: List[str],
        source_node_id: Optional[str] = None,
        target_node_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not nodes:
            raise ValueError("Cannot run a what-if comparison on an empty architecture.")

        baseline = evaluate_architecture_simulation(
            nodes=copy.deepcopy(nodes),
            edges=copy.deepcopy(edges),
            state_overrides={},
            disabled_edge_ids=[],
            source_node_id=source_node_id,
            target_node_id=target_node_id,
        )

        modified = evaluate_architecture_simulation(
            nodes=copy.deepcopy(nodes),
            edges=copy.deepcopy(edges),
            state_overrides=dict(state_overrides or {}),
            disabled_edge_ids=list(disabled_edge_ids or []),
            source_node_id=source_node_id,
            target_node_id=target_node_id,
        )

        baseline_healthy = {r["node_id"] for r in baseline["resource_states"] if r["healthy"]}
        newly_unavailable = [
            r for r in modified["resource_states"] if r["node_id"] in baseline_healthy and not r["healthy"]
        ]

        baseline_connected = {e["edge_id"] for e in baseline["edge_results"] if e["status"] == "CONNECTED"}
        newly_broken_links = [
            e for e in modified["edge_results"] if e["edge_id"] in baseline_connected and e["status"] != "CONNECTED"
        ]

        return {
            "comparison_id": f"whatif-{uuid.uuid4().hex[:8]}",
            "design_id": design_id,
            "design_name": design_name,
            "scenario_name": scenario_name,
            "compared_at": _now_iso(),
            "baseline": baseline,
            "scenario": modified,
            "delta": {
                "health_transition": f"{baseline['overall_health']} -> {modified['overall_health']}",
                "newly_unavailable_resources": newly_unavailable,
                "newly_broken_connections": newly_broken_links,
                "connected_resource_delta": (
                    modified["analytics"]["connected_resources"]
                    - baseline["analytics"]["connected_resources"]
                ),
                "successful_connection_delta": (
                    modified["analytics"]["successful_connections"]
                    - baseline["analytics"]["successful_connections"]
                ),
            },
        }

    def _public_view(self, session: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "simulation_id": session["simulation_id"],
            "design_id": session["design_id"],
            "design_name": session["design_name"],
            "scenario_name": session["scenario_name"],
            "mode": session["mode"],
            "lifecycle_state": session["lifecycle_state"],
            "started_at": session["started_at"],
            "paused_at": session["paused_at"],
            "completed_at": session["completed_at"],
            "state_overrides": dict(session["state_overrides"]),
            "disabled_edge_ids": list(session["disabled_edge_ids"]),
            "source_node_id": session["source_node_id"],
            "target_node_id": session["target_node_id"],
            "evaluation": session["evaluation"],
            "logs": list(session["logs"]),
        }


simulation_store = SimulationSessionStore()
