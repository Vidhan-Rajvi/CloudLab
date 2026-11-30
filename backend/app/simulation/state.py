from enum import Enum


class SimulationLifecycleState(str, Enum):
    IDLE = "idle"
    PREPARING = "preparing"
    RUNNING = "running"
    PAUSED = "paused"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class SimulatedResourceState(str, Enum):
    RUNNING = "RUNNING"
    AVAILABLE = "AVAILABLE"
    STARTING = "STARTING"
    STOPPED = "STOPPED"
    FAILED = "FAILED"
    UNREACHABLE = "UNREACHABLE"


class OverallArchitectureHealth(str, Enum):
    HEALTHY = "HEALTHY"
    DEGRADED = "DEGRADED"
    FAILED = "FAILED"


HEALTHY_RESOURCE_STATES = {
    SimulatedResourceState.RUNNING.value,
    SimulatedResourceState.AVAILABLE.value,
}

STORAGE_CATEGORIES = {"STORAGE"}
