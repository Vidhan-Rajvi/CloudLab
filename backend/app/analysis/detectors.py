import copy
from typing import Any, Dict, List, Optional, Set, Tuple

from app.simulation.engine import evaluate_architecture_simulation


# Transparent baseline monthly unit estimates (USD, us-east-1 reference assumptions)
CATEGORY_UNIT_COSTS: Dict[str, Dict[str, Any]] = {
    "CLOUD": {
        "base_monthly_usd": 0.0,
        "unit_label": "Account / Region Boundary",
        "assumption": "Cloud environment container incurs $0 direct base charge; underlying resources billed separately.",
    },
    "NETWORKING": {
        "base_monthly_usd": 32.0,
        "unit_label": "Managed Gateway / Load Balancer / Subnet",
        "assumption": "Estimated at ~$0.044/hr (730 hrs/mo) equivalent for managed NAT/ALB/gateway networking.",
    },
    "COMPUTE": {
        "base_monthly_usd": 62.0,
        "unit_label": "General-Purpose Compute Instance (2 vCPU, 4 GB RAM)",
        "assumption": "Estimated on-demand Linux VM/container baseline at ~$0.085/hr for 730 hours/month.",
    },
    "DATABASE": {
        "base_monthly_usd": 88.0,
        "unit_label": "Managed Relational/NoSQL Instance + 50 GB SSD",
        "assumption": "Single-AZ db.t3.medium-class baseline (~$0.12/hr + storage); multiplied by 2.0x when Multi-AZ is enabled.",
    },
    "STORAGE": {
        "base_monthly_usd": 14.0,
        "unit_label": "Object/Block Storage (500 GB Standard Tier)",
        "assumption": "Estimated at ~$0.023/GB-month plus standard read/write request allowance.",
    },
    "SECURITY": {
        "base_monthly_usd": 12.0,
        "unit_label": "Managed Firewall / WAF / IAM Policy Control",
        "assumption": "Security groups incur $0; managed WAF/KMS baseline averaged across security controls.",
    },
    "CLOUD SERVICES": {
        "base_monthly_usd": 24.0,
        "unit_label": "Managed Queue / Monitoring / Edge Service",
        "assumption": "Estimated moderate request/ingestion volume for managed platform services.",
    },
}

REGION_MULTIPLIERS: Dict[str, float] = {
    "us-east-1": 1.00,
    "us-west-2": 1.03,
    "eu-west-1": 1.08,
    "eu-central-1": 1.11,
    "ap-south-1": 1.04,
    "ap-southeast-1": 1.12,
}


def _node_label(node: Dict[str, Any]) -> str:
    data = node.get("data") or {}
    return str(data.get("label") or node.get("id") or "Resource")


def _node_category(node: Dict[str, Any]) -> str:
    data = node.get("data") or {}
    return str(data.get("category") or "COMPUTE").upper()


def _node_config(node: Dict[str, Any]) -> Dict[str, Any]:
    data = node.get("data") or {}
    cfg = data.get("config")
    return cfg if isinstance(cfg, dict) else {}


def analyze_architecture_topology(
    nodes: List[Dict[str, Any]],
    edges: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """11.2 — Deterministic architecture structure, topology, and dependency analysis."""
    node_map: Dict[str, Dict[str, Any]] = {str(n["id"]): n for n in nodes if "id" in n}
    adjacency: Dict[str, Set[str]] = {nid: set() for nid in node_map}
    category_counts: Dict[str, int] = {}
    unconfigured_nodes: List[str] = []

    for nid, node in node_map.items():
        cat = _node_category(node)
        category_counts[cat] = category_counts.get(cat, 0) + 1
        if not (node.get("data") or {}).get("configured"):
            unconfigured_nodes.append(_node_label(node))

    valid_edges = 0
    invalid_edges = 0
    for edge in edges:
        src = str(edge.get("source") or "")
        tgt = str(edge.get("target") or "")
        if src in node_map and tgt in node_map and src != tgt:
            adjacency[src].add(tgt)
            adjacency[tgt].add(src)
            valid_edges += 1
        else:
            invalid_edges += 1

    isolated_nodes = [
        {"node_id": nid, "label": _node_label(node_map[nid]), "category": _node_category(node_map[nid])}
        for nid, neighbors in adjacency.items()
        if len(node_map) > 1 and len(neighbors) == 0
    ]

    # Detect architecture pattern
    has_cloud = category_counts.get("CLOUD", 0) > 0
    has_net = category_counts.get("NETWORKING", 0) > 0
    has_compute = category_counts.get("COMPUTE", 0) > 0
    has_db = category_counts.get("DATABASE", 0) > 0
    has_storage = category_counts.get("STORAGE", 0) > 0

    if has_net and has_compute and has_db:
        pattern = "Multi-Tier Networked Cloud Architecture"
    elif has_compute and has_db:
        pattern = "Two-Tier Application & Database Stack"
    elif has_compute and has_storage:
        pattern = "Compute + Object/Block Storage Pipeline"
    elif has_compute:
        pattern = "Single-Tier Compute Workload"
    else:
        pattern = "Foundational / Custom Infrastructure Topology"

    # Check if compute and database exist without a direct or 2-hop dependency path
    compute_ids = [nid for nid, n in node_map.items() if _node_category(n) == "COMPUTE"]
    db_ids = [nid for nid, n in node_map.items() if _node_category(n) == "DATABASE"]
    db_connected_to_compute = False
    for cid in compute_ids:
        visited = {cid}
        frontier = list(adjacency[cid])
        for hop1 in frontier:
            if hop1 in db_ids:
                db_connected_to_compute = True
            visited.add(hop1)
            for hop2 in adjacency[hop1]:
                if hop2 in db_ids:
                    db_connected_to_compute = True

    findings: List[Dict[str, Any]] = []
    if invalid_edges > 0:
        findings.append(
            {
                "id": "topo-invalid-edges",
                "domain": "architecture",
                "severity": "high",
                "title": f"{invalid_edges} broken or self-referencing connection(s)",
                "explanation": "One or more links point to missing nodes or loop back to the same resource.",
                "affected_resources": [],
                "recommendation": "Remove broken links and reconnect valid source and target resources.",
                "limitations": "Static graph inspection only; runtime packet routing is evaluated during simulation.",
            }
        )

    if isolated_nodes:
        findings.append(
            {
                "id": "topo-isolated-nodes",
                "domain": "architecture",
                "severity": "medium",
                "title": f"{len(isolated_nodes)} isolated component(s) detached from topology",
                "explanation": "Disconnected resources do not participate in network traffic or dependency paths.",
                "affected_resources": [item["label"] for item in isolated_nodes],
                "recommendation": "Connect isolated components into your VPC/subnet or compute tier, or remove unused nodes.",
                "limitations": "Intentional standby or out-of-band resources may appear isolated in static diagrams.",
            }
        )

    if compute_ids and db_ids and not db_connected_to_compute:
        findings.append(
            {
                "id": "topo-compute-db-disconnected",
                "domain": "architecture",
                "severity": "high",
                "title": "Application compute tier has no dependency path to database tier",
                "explanation": "Compute and database resources are both present, but no valid connection links them.",
                "affected_resources": [_node_label(node_map[i]) for i in (compute_ids + db_ids)],
                "recommendation": "Connect your Compute instance/service to the Database resource (or via private subnet).",
                "limitations": "Assumes synchronous application-to-database connectivity is required.",
            }
        )

    if unconfigured_nodes:
        findings.append(
            {
                "id": "topo-unconfigured-defaults",
                "domain": "architecture",
                "severity": "low",
                "title": f"{len(unconfigured_nodes)} resource(s) still using unreviewed default settings",
                "explanation": "Default component parameters have not been explicitly reviewed or customized.",
                "affected_resources": unconfigured_nodes,
                "recommendation": "Open each resource's Configuration Panel to verify sizing, CIDR, and availability options.",
                "limitations": "Default parameters may be acceptable for early prototypes.",
            }
        )

    return {
        "pattern": pattern,
        "total_nodes": len(node_map),
        "total_edges": len(edges),
        "valid_edges": valid_edges,
        "category_breakdown": category_counts,
        "isolated_nodes": isolated_nodes,
        "has_cloud_boundary": has_cloud,
        "findings": findings,
    }


def analyze_simulation_outcome(
    nodes: List[Dict[str, Any]],
    edges: List[Dict[str, Any]],
    simulation_evaluation: Optional[Dict[str, Any]] = None,
    session_missing: bool = False,
) -> Dict[str, Any]:
    """11.3 — Interpret Phase 10 simulation outcomes (or run a fresh baseline evaluation)."""
    source = "provided_session"
    evaluation = simulation_evaluation
    if evaluation is None:
        source = "fresh_baseline_simulation"
        evaluation = evaluate_architecture_simulation(nodes=nodes, edges=edges)

    overall_health = evaluation.get("overall_health", "UNKNOWN")
    resource_states = evaluation.get("resource_states") or []
    edge_results = evaluation.get("edge_results") or []
    traffic_trace = evaluation.get("traffic_trace")

    unhealthy_resources = [r for r in resource_states if not r.get("healthy")]
    broken_edges = [e for e in edge_results if e.get("status") != "CONNECTED"]

    findings: List[Dict[str, Any]] = []
    if session_missing:
        findings.append(
            {
                "id": "sim-session-expired",
                "domain": "simulation",
                "severity": "info",
                "title": "Referenced simulation session expired; evaluated fresh baseline",
                "explanation": "In-memory simulation sessions expire when the server restarts or stops; CloudLab ran a fresh baseline simulation.",
                "affected_resources": [],
                "recommendation": "Start a new interactive simulation session in Simulation Studio if you want to inject custom failures.",
                "limitations": "In-memory sessions are ephemeral by design.",
            }
        )

    if unhealthy_resources:
        findings.append(
            {
                "id": "sim-unhealthy-resources",
                "domain": "simulation",
                "severity": "critical" if overall_health == "FAILED" else "high",
                "title": f"{len(unhealthy_resources)} resource(s) failed or unreachable in simulation",
                "explanation": "Simulated failure or network isolation prevented downstream components from remaining operational.",
                "affected_resources": [f"{r['label']} ({r['state']})" for r in unhealthy_resources],
                "recommendation": "Add redundant failover paths or recover failed upstream dependencies.",
                "limitations": "Derived from deterministic graph state propagation rather than live telemetry.",
            }
        )

    if broken_edges:
        findings.append(
            {
                "id": "sim-broken-links",
                "domain": "simulation",
                "severity": "high",
                "title": f"{len(broken_edges)} degraded or disconnected network link(s)",
                "explanation": "Traffic cannot traverse links whose endpoints are stopped/failed or manually disconnected.",
                "affected_resources": [
                    f"{e.get('source_label')} -> {e.get('target_label')} ({e.get('status')})"
                    for e in broken_edges
                ],
                "recommendation": "Restore failed endpoints or provide alternate routing paths across availability zones.",
                "limitations": "Simulated link state reflects canvas topology only.",
            }
        )

    if traffic_trace and traffic_trace.get("status") != "SUCCESS":
        findings.append(
            {
                "id": "sim-blocked-traffic",
                "domain": "simulation",
                "severity": "high",
                "title": f"Simulated traffic path {traffic_trace.get('status')}",
                "explanation": traffic_trace.get("reason") or "End-to-end simulated request did not complete.",
                "affected_resources": traffic_trace.get("node_ids") or [],
                "recommendation": "Verify intermediate gateways, subnets, and target resource health along the request path.",
                "limitations": "Evaluates shortest path connectivity without stateful firewall packet inspection.",
            }
        )

    return {
        "evaluation_source": source,
        "overall_health": overall_health,
        "summary": evaluation.get("summary", ""),
        "analytics": evaluation.get("analytics") or {},
        "unhealthy_count": len(unhealthy_resources),
        "broken_link_count": len(broken_edges),
        "traffic_status": traffic_trace.get("status") if traffic_trace else "NOT_RUN",
        "findings": findings,
    }


def analyze_security_and_reliability(
    nodes: List[Dict[str, Any]],
    edges: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """11.4 — Deterministic security and reliability risk detection."""
    findings: List[Dict[str, Any]] = []
    node_map = {str(n["id"]): n for n in nodes if "id" in n}

    compute_nodes = [n for n in node_map.values() if _node_category(n) == "COMPUTE"]
    db_nodes = [n for n in node_map.values() if _node_category(n) == "DATABASE"]
    security_nodes = [n for n in node_map.values() if _node_category(n) == "SECURITY"]
    storage_nodes = [n for n in node_map.values() if _node_category(n) == "STORAGE"]
    network_nodes = [n for n in node_map.values() if _node_category(n) == "NETWORKING"]

    # Security checks
    if (compute_nodes or db_nodes) and not security_nodes:
        findings.append(
            {
                "id": "sec-missing-controls",
                "domain": "security",
                "severity": "high",
                "title": "No Security Group, Firewall, or IAM control protecting workload",
                "explanation": "Compute and data tiers lack an explicit security boundary or access-control component.",
                "affected_resources": [_node_label(n) for n in (compute_nodes + db_nodes)],
                "recommendation": "Add a Security Group or Firewall resource and attach it to your compute and database tiers.",
                "limitations": "Architecture diagram check only; actual cloud IAM/SG rules must be enforced at deployment.",
            }
        )

    for sec in security_nodes:
        cfg = _node_config(sec)
        if str(cfg.get("policyMode") or "").lower() == "audit only":
            findings.append(
                {
                    "id": f"sec-audit-only-{sec['id']}",
                    "domain": "security",
                    "severity": "medium",
                    "title": f"{_node_label(sec)} is configured in Audit Only mode",
                    "explanation": "Audit-only security policies log traffic without blocking unauthorized requests.",
                    "affected_resources": [_node_label(sec)],
                    "recommendation": "Switch Enforcement Mode to 'Enforce' before promoting to production.",
                    "limitations": "Audit mode may be intentional during initial traffic baselining.",
                }
            )

    # Check if a gateway/internet node connects directly to a database without compute/security in between
    gateway_ids = {
        nid
        for nid, n in node_map.items()
        if any(k in _node_label(n).lower() for k in ("internet", "gateway", "cdn"))
    }
    db_ids = {str(n["id"]) for n in db_nodes}
    for edge in edges:
        src = str(edge.get("source") or "")
        tgt = str(edge.get("target") or "")
        if (src in gateway_ids and tgt in db_ids) or (tgt in gateway_ids and src in db_ids):
            findings.append(
                {
                    "id": f"sec-public-db-exposure-{edge.get('id', src)}",
                    "domain": "security",
                    "severity": "critical",
                    "title": "Database directly connected to public internet/gateway entry point",
                    "explanation": "Exposing a database directly to an internet gateway dramatically increases attack surface.",
                    "affected_resources": [
                        _node_label(node_map[src]),
                        _node_label(node_map[tgt]),
                    ],
                    "recommendation": "Place the database inside a private subnet and route traffic exclusively through an application compute tier.",
                    "limitations": "Based on topology links; subnet route tables and NACLs are not parsed.",
                }
            )

    # Reliability & SPOF checks
    if len(compute_nodes) == 1:
        findings.append(
            {
                "id": "rel-single-compute-spof",
                "domain": "reliability",
                "severity": "high",
                "title": "Single compute instance creates a Single Point of Failure (SPOF)",
                "explanation": "If this lone compute node fails or undergoes maintenance, application availability drops to zero.",
                "affected_resources": [_node_label(compute_nodes[0])],
                "recommendation": "Deploy at least two compute instances behind a Load Balancer across multiple Availability Zones.",
                "limitations": "Stateless application design is required for horizontal instance failover.",
            }
        )

    for db in db_nodes:
        cfg = _node_config(db)
        if str(cfg.get("multiAz") or "Disabled").lower() != "enabled":
            findings.append(
                {
                    "id": f"rel-db-single-az-{db['id']}",
                    "domain": "reliability",
                    "severity": "high",
                    "title": f"Single-AZ database ({_node_label(db)}) lacks automatic failover",
                    "explanation": "Multi-AZ is disabled, leaving the primary database vulnerable to zone-level outages.",
                    "affected_resources": [_node_label(db)],
                    "recommendation": "Enable Multi-AZ replication in the database configuration panel for synchronous standby failover.",
                    "limitations": "Enabling Multi-AZ increases monthly database infrastructure cost by approximately 2x.",
                }
            )

    if db_nodes and not storage_nodes:
        findings.append(
            {
                "id": "rel-missing-backup-storage",
                "domain": "reliability",
                "severity": "medium",
                "title": "No dedicated object/backup storage tier detected",
                "explanation": "Architectures with stateful databases benefit from separate durable storage for snapshots and disaster recovery.",
                "affected_resources": [_node_label(n) for n in db_nodes],
                "recommendation": "Add an Object Storage / S3 Backup Bucket component for automated snapshots and archival.",
                "limitations": "Managed databases may include built-in automated snapshots not represented as a separate canvas node.",
            }
        )

    if (compute_nodes or db_nodes) and not network_nodes:
        findings.append(
            {
                "id": "rel-missing-vpc-isolation",
                "domain": "reliability",
                "severity": "medium",
                "title": "No VPC or subnet segmentation modeled",
                "explanation": "Workloads are not grouped inside an isolated virtual network or private subnet boundary.",
                "affected_resources": [_node_label(n) for n in (compute_nodes + db_nodes)],
                "recommendation": "Add a VPC and Private Subnet to separate public ingress from internal backend tiers.",
                "limitations": "Logical network isolation assumption based on canvas components.",
            }
        )

    return findings


def analyze_performance_and_scalability(
    nodes: List[Dict[str, Any]],
    edges: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """11.5 — Architecture-based performance bottleneck and scalability opportunity analysis."""
    findings: List[Dict[str, Any]] = []
    node_map = {str(n["id"]): n for n in nodes if "id" in n}

    compute_nodes = [n for n in node_map.values() if _node_category(n) == "COMPUTE"]
    db_nodes = [n for n in node_map.values() if _node_category(n) == "DATABASE"]
    has_load_balancer = any(
        "load balancer" in _node_label(n).lower() or "alb" in _node_label(n).lower()
        for n in node_map.values()
    )
    has_cache = any(
        "redis" in _node_label(n).lower() or "cache" in _node_label(n).lower()
        for n in node_map.values()
    )

    if len(compute_nodes) >= 1 and not has_load_balancer:
        findings.append(
            {
                "id": "perf-no-load-balancer",
                "domain": "performance",
                "severity": "medium",
                "title": "No Load Balancer to distribute incoming traffic",
                "explanation": "Traffic hits compute directly without Layer 4/7 request distribution, health checks, or horizontal scale-out.",
                "affected_resources": [_node_label(n) for n in compute_nodes],
                "recommendation": "Place an Application Load Balancer in front of your compute tier to enable horizontal auto-scaling.",
                "limitations": "Architecture-level assessment; actual throughput depends on measured request RPS and payload size.",
            }
        )

    if len(compute_nodes) >= 2 and db_nodes and not has_cache:
        findings.append(
            {
                "id": "perf-db-read-bottleneck",
                "domain": "performance",
                "severity": "medium",
                "title": "Multiple compute nodes share a database without an in-memory cache",
                "explanation": "As compute scales horizontally, repetitive read queries can saturate primary database IOPS and CPU.",
                "affected_resources": [_node_label(n) for n in db_nodes],
                "recommendation": "Introduce a managed Redis/in-memory cache tier or read replica for read-heavy workloads.",
                "limitations": "Effectiveness depends on application cache-hit ratio and data consistency requirements.",
            }
        )

    # Check high fan-in degree on any single node
    in_degree: Dict[str, int] = {nid: 0 for nid in node_map}
    for edge in edges:
        tgt = str(edge.get("target") or "")
        if tgt in in_degree:
            in_degree[tgt] += 1

    for nid, deg in in_degree.items():
        if deg >= 4:
            findings.append(
                {
                    "id": f"perf-high-fanin-{nid}",
                    "domain": "performance",
                    "severity": "low",
                    "title": f"High dependency concentration on {_node_label(node_map[nid])} ({deg} incoming links)",
                    "explanation": "Concentrating many upstream dependencies on a single component can create a localized contention hotspot.",
                    "affected_resources": [_node_label(node_map[nid])],
                    "recommendation": "Review connection pooling, concurrency limits, and horizontal partitioning for this component.",
                    "limitations": "Topological fan-in indicator; not a live APM latency measurement.",
                }
            )

    return findings


def estimate_infrastructure_cost(
    nodes: List[Dict[str, Any]],
    target_region: str = "us-east-1",
) -> Dict[str, Any]:
    """11.6 — Transparent monthly cost estimation with documented assumptions."""
    region = target_region if target_region in REGION_MULTIPLIERS else "us-east-1"
    multiplier = REGION_MULTIPLIERS[region]

    line_items: List[Dict[str, Any]] = []
    total_monthly = 0.0

    for node in nodes:
        nid = str(node.get("id") or "")
        label = _node_label(node)
        category = _node_category(node)
        cfg = _node_config(node)

        spec = CATEGORY_UNIT_COSTS.get(
            category,
            {
                "base_monthly_usd": 25.0,
                "unit_label": "Standard Cloud Resource",
                "assumption": "Default baseline estimate for uncategorized cloud component.",
            },
        )
        base = float(spec["base_monthly_usd"])
        notes: List[str] = [spec["assumption"]]

        # Adjust database cost transparently if Multi-AZ is enabled
        if category == "DATABASE" and str(cfg.get("multiAz") or "").lower() == "enabled":
            base *= 2.0
            notes.append("Multi-AZ enabled: 2.0x standby replica multiplier applied.")

        # Adjust compute cost transparently if instance count > 1
        raw_count = cfg.get("instances") or cfg.get("replicas") or 1
        try:
            count = max(1, min(32, int(raw_count)))
        except (TypeError, ValueError):
            count = 1
        if count > 1:
            base *= count
            notes.append(f"Scaled by {count} configured instances/replicas.")

        estimated = round(base * multiplier, 2)
        total_monthly = round(total_monthly + estimated, 2)

        line_items.append(
            {
                "node_id": nid,
                "label": label,
                "category": category,
                "unit_basis": spec["unit_label"],
                "estimated_monthly_usd": estimated,
                "notes": " ".join(notes),
            }
        )

    optimizations: List[Dict[str, Any]] = []
    compute_total = sum(i["estimated_monthly_usd"] for i in line_items if i["category"] == "COMPUTE")
    db_total = sum(i["estimated_monthly_usd"] for i in line_items if i["category"] == "DATABASE")

    if compute_total > 0:
        optimizations.append(
            {
                "title": "1-Year Reserved / Savings Plan Commitment on Steady-State Compute",
                "estimated_monthly_savings_usd": round(compute_total * 0.28, 2),
                "assumption": "Assumes ~28% discount vs. on-demand hourly rates for continuous 24/7 compute workloads.",
            }
        )
    if db_total > 0:
        optimizations.append(
            {
                "title": "Automated Off-Hours Pause for Non-Production Databases",
                "estimated_monthly_savings_usd": round(db_total * 0.35, 2),
                "assumption": "Assumes dev/staging database instances run ~12 hrs/day on weekdays instead of 730 hrs/month.",
            }
        )

    return {
        "currency": "USD",
        "billing_period": "monthly (730 hours)",
        "region": region,
        "region_multiplier": multiplier,
        "pricing_basis_date": "2026-Q4 Reference Baseline",
        "is_estimate": True,
        "disclaimer": (
            "Transparent architectural cost estimate based on standard reference unit rates. "
            "Not a live AWS/Azure/GCP billing quotation; actual charges depend on traffic, storage IOPS, and reserved commitments."
        ),
        "estimated_monthly_total_usd": total_monthly,
        "estimated_annual_total_usd": round(total_monthly * 12, 2),
        "line_items": line_items,
        "optimization_opportunities": optimizations,
    }


def build_proposed_improvement_draft(
    nodes: List[Dict[str, Any]],
    edges: List[Dict[str, Any]],
    improvement_id: str = "auto_ha_hardening",
) -> Tuple[str, str, List[Dict[str, Any]], List[Dict[str, Any]]]:
    """11.9 — Generate a non-destructive improved draft architecture for What-If comparison."""
    proposed_nodes = copy.deepcopy(nodes)
    proposed_edges = copy.deepcopy(edges)
    existing_ids = {str(n.get("id")) for n in proposed_nodes}

    def _unique_id(prefix: str) -> str:
        idx = 1
        while f"{prefix}-{idx}" in existing_ids:
            idx += 1
        new_id = f"{prefix}-{idx}"
        existing_ids.add(new_id)
        return new_id

    changes: List[str] = []

    compute_nodes = [n for n in proposed_nodes if _node_category(n) == "COMPUTE"]
    db_nodes = [n for n in proposed_nodes if _node_category(n) == "DATABASE"]
    sec_nodes = [n for n in proposed_nodes if _node_category(n) == "SECURITY"]
    storage_nodes = [n for n in proposed_nodes if _node_category(n) == "STORAGE"]

    # 1. Add secondary compute instance + Load Balancer if single compute exists
    if len(compute_nodes) == 1:
        primary_compute = compute_nodes[0]
        pos = primary_compute.get("position") or {"x": 400, "y": 140}

        lb_id = _unique_id("alb-ha")
        proposed_nodes.append(
            {
                "id": lb_id,
                "type": "infrastructure",
                "position": {"x": max(40, pos.get("x", 400) - 180), "y": pos.get("y", 140)},
                "data": {
                    "label": "Application Load Balancer",
                    "category": "NETWORKING",
                    "description": "Multi-AZ Layer 7 traffic distributor",
                    "icon": "⇄",
                    "color": "purple",
                    "componentId": "load-balancer",
                    "configured": True,
                    "config": {"region": "us-east-1"},
                },
            }
        )

        replica_id = _unique_id("compute-ha")
        replica_node = copy.deepcopy(primary_compute)
        replica_node["id"] = replica_id
        replica_node["position"] = {"x": pos.get("x", 400), "y": pos.get("y", 140) + 150}
        replica_node["data"]["label"] = f"{_node_label(primary_compute)} (AZ-2 Standby)"
        proposed_nodes.append(replica_node)

        proposed_edges.append(
            {
                "id": f"edge-{lb_id}-{primary_compute['id']}",
                "source": lb_id,
                "target": str(primary_compute["id"]),
                "label": "routes to",
                "type": "smoothstep",
                "animated": True,
            }
        )
        proposed_edges.append(
            {
                "id": f"edge-{lb_id}-{replica_id}",
                "source": lb_id,
                "target": replica_id,
                "label": "balances",
                "type": "smoothstep",
                "animated": True,
            }
        )
        if db_nodes:
            proposed_edges.append(
                {
                    "id": f"edge-{replica_id}-{db_nodes[0]['id']}",
                    "source": replica_id,
                    "target": str(db_nodes[0]["id"]),
                    "label": "queries",
                    "type": "smoothstep",
                    "animated": True,
                }
            )
        changes.append("Added Application Load Balancer and secondary AZ-2 Compute node to eliminate compute SPOF.")

    # 2. Enable Multi-AZ on single-AZ databases
    for db in db_nodes:
        data = db.setdefault("data", {})
        cfg = data.setdefault("config", {})
        if str(cfg.get("multiAz") or "Disabled").lower() != "enabled":
            cfg["multiAz"] = "Enabled"
            data["configured"] = True
            changes.append(f"Enabled Multi-AZ automatic failover on '{_node_label(db)}'.")

    # 3. Add Security Group if missing
    if (compute_nodes or db_nodes) and not sec_nodes:
        target_node = compute_nodes[0] if compute_nodes else db_nodes[0]
        pos = target_node.get("position") or {"x": 400, "y": 140}
        sg_id = _unique_id("sg-hardened")
        proposed_nodes.append(
            {
                "id": sg_id,
                "type": "infrastructure",
                "position": {"x": pos.get("x", 400), "y": max(20, pos.get("y", 140) - 140)},
                "data": {
                    "label": "Managed Security Group",
                    "category": "SECURITY",
                    "description": "Enforced stateful ingress/egress rules",
                    "icon": "🛡",
                    "color": "red",
                    "componentId": "security-group",
                    "configured": True,
                    "config": {"policyMode": "Enforce", "region": "us-east-1"},
                },
            }
        )
        proposed_edges.append(
            {
                "id": f"edge-{sg_id}-{target_node['id']}",
                "source": sg_id,
                "target": str(target_node["id"]),
                "label": "secures",
                "type": "smoothstep",
                "animated": True,
            }
        )
        changes.append("Added enforced Security Group to protect workload traffic boundaries.")

    # 4. Add S3 Backup Bucket if database exists without storage
    if db_nodes and not storage_nodes:
        db_node = db_nodes[0]
        pos = db_node.get("position") or {"x": 700, "y": 140}
        bkp_id = _unique_id("backup-s3")
        proposed_nodes.append(
            {
                "id": bkp_id,
                "type": "infrastructure",
                "position": {"x": pos.get("x", 700), "y": pos.get("y", 140) + 150},
                "data": {
                    "label": "S3 Snapshot Backup Bucket",
                    "category": "STORAGE",
                    "description": "Automated database snapshot & DR archive",
                    "icon": "◫",
                    "color": "green",
                    "componentId": "s3-bucket",
                    "configured": True,
                    "config": {"region": "us-east-1"},
                },
            }
        )
        proposed_edges.append(
            {
                "id": f"edge-{db_node['id']}-{bkp_id}",
                "source": str(db_node["id"]),
                "target": bkp_id,
                "label": "backs up to",
                "type": "smoothstep",
                "animated": True,
            }
        )
        changes.append("Added S3 Snapshot Backup Bucket for database disaster recovery.")

    if not changes:
        changes.append("Architecture already includes Multi-AZ, security controls, and multi-node resilience.")

    title = "High-Availability & Security Hardened Architecture"
    summary = " ".join(changes)
    return title, summary, proposed_nodes, proposed_edges
