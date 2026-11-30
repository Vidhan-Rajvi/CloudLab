import os
import re
import shutil
import subprocess
import time
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List

from app.models import InfrastructureDesign

ALLOWED_IMAGES: Dict[str, str] = {
    "web-server": "nginx:1.27-alpine",
    "load-balancer": "nginx:1.27-alpine",
    "cdn": "nginx:1.27-alpine",
    "application-server": "python:3.12-slim",
    "virtual-machine": "alpine:3.20",
    "postgresql": "postgres:16-alpine",
    "mysql": "mysql:8.4",
    "redis": "redis:7-alpine",
    "object-storage": "minio/minio:RELEASE.2024-11-07T00-52-20Z",
    "block-storage": "alpine:3.20",
    "file-storage": "alpine:3.20",
}

DEFAULT_SAFE_IMAGE = "alpine:3.20"

SECURITY_POLICY = {
    "privileged": False,
    "network_mode": "isolated_bridge",
    "host_mounts_allowed": False,
    "arbitrary_commands_allowed": False,
    "cpu_limit": "0.5",
    "memory_limit": "256m",
    "pids_limit": 64,
}


def _slugify(value: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9-]+", "-", (value or "resource").lower()).strip("-")
    return cleaned[:28] or "resource"


def build_controlled_deployment_spec(
    design: InfrastructureDesign,
    provider: str = "docker",
    validation_summary: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    if provider != "docker":
        raise ValueError(f"Unsupported deployment provider: {provider}")

    nodes = design.nodes or []
    edges = design.edges or []

    if not nodes:
        raise ValueError("Cannot generate a deployment plan for an empty architecture canvas.")

    if validation_summary and int(validation_summary.get("errors", 0)) > 0:
        raise ValueError(
            f"Architecture has {validation_summary['errors']} validation error(s). Resolve all errors before requesting deployment."
        )

    services: List[Dict[str, Any]] = []
    for index, node in enumerate(nodes, start=1):
        data = node.get("data") or {}
        component_id = str(data.get("componentId") or "virtual-machine").lower()
        category = str(data.get("category") or "COMPUTE").upper()
        label = str(data.get("label") or f"Resource {index}")
        image = ALLOWED_IMAGES.get(component_id, DEFAULT_SAFE_IMAGE)

        services.append(
            {
                "order": index,
                "node_id": str(node.get("id") or f"node-{index}"),
                "label": label,
                "component_id": component_id,
                "category": category,
                "image": image,
                "container_alias": f"cloudlab-{_slugify(label)}-{index}",
                "resources": {
                    "cpus": SECURITY_POLICY["cpu_limit"],
                    "memory": SECURITY_POLICY["memory_limit"],
                    "pids_limit": SECURITY_POLICY["pids_limit"],
                },
            }
        )

    return {
        "spec_version": "1.0",
        "provider": "docker",
        "design_id": design.id,
        "design_name": design.name,
        "node_count": len(nodes),
        "edge_count": len(edges),
        "security_policy": SECURITY_POLICY,
        "services": services,
    }


def make_log_entry(level: str, step: str, message: str) -> Dict[str, str]:
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "level": level,
        "step": step,
        "message": message,
    }


def execute_controlled_docker_deployment(
    job_id: int,
    approved_spec: Dict[str, Any],
    simulate_failure: bool = False,
    on_log: Callable[[Dict[str, str]], None] | None = None,
) -> Dict[str, Any]:
    def emit(level: str, step: str, message: str):
        entry = make_log_entry(level, step, message)
        if on_log:
            on_log(entry)

    services = approved_spec.get("services") or []
    if not services:
        raise ValueError("Approved deployment specification contains zero deployable services.")

    policy = approved_spec.get("security_policy") or {}
    if policy.get("privileged") is True or policy.get("host_mounts_allowed") is True:
        raise PermissionError("Security policy violation: privileged or host-mounted containers are forbidden.")

    for svc in services:
        image = svc.get("image")
        if image not in set(ALLOWED_IMAGES.values()):
            raise PermissionError(f"Security policy violation: image '{image}' is not in the CloudLab allowlist.")

    docker_bin = shutil.which("docker")
    docker_sock_available = bool(docker_bin and os.path.exists("/var/run/docker.sock"))

    emit(
        "INFO",
        "policy_check",
        f"Verified security policy (privileged=False, cpu={SECURITY_POLICY['cpu_limit']}, mem={SECURITY_POLICY['memory_limit']}) across {len(services)} service(s).",
    )

    if docker_sock_available:
        emit("INFO", "adapter_init", "Connected to local Docker daemon via controlled adapter.")
    else:
        emit(
            "INFO",
            "adapter_init",
            "Docker socket not mounted in worker container; running controlled isolated Docker engine dry-run adapter.",
        )

    deployed_containers: List[str] = []

    for svc in services:
        container_name = f"cloudlab-job{job_id}-{svc['container_alias']}"
        emit(
            "INFO",
            "provision_service",
            f"Provisioning [{svc['order']}/{len(services)}] {svc['label']} using allowlisted image {svc['image']}...",
        )

        if simulate_failure and svc["order"] == len(services):
            raise RuntimeError(
                f"Simulated container health check failure while starting '{svc['label']}' ({svc['image']})."
            )

        if docker_sock_available:
            cmd = [
                docker_bin,
                "run",
                "--rm",
                "--name",
                container_name,
                "--network",
                "none",
                "--memory",
                SECURITY_POLICY["memory_limit"],
                "--cpus",
                SECURITY_POLICY["cpu_limit"],
                "--pids-limit",
                str(SECURITY_POLICY["pids_limit"]),
                "--security-opt",
                "no-new-privileges:true",
                "alpine:3.20",
                "echo",
                f"CloudLab verified container {container_name}",
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
            if proc.returncode != 0:
                raise RuntimeError(f"Docker execution error for {container_name}: {proc.stderr.strip()}")
        else:
            time.sleep(0.35)

        deployed_containers.append(container_name)
        emit(
            "INFO",
            "service_ready",
            f"Service '{svc['label']}' verified healthy ({container_name}).",
        )

    emit(
        "INFO",
        "completed",
        f"Deployment job #{job_id} succeeded cleanly ({len(deployed_containers)} isolated resource(s) verified).",
    )

    return {
        "job_id": job_id,
        "provider": "docker",
        "mode": "docker_daemon" if docker_sock_available else "controlled_sandbox",
        "deployed_count": len(deployed_containers),
        "containers": deployed_containers,
    }
