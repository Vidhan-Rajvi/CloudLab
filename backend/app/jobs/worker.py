import signal
import time
import sys
import os
import redis

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../../")))

from config.redis import redis_client
from app.jobs.queue import get_job, update_job, JOB_QUEUE_KEY
from app.utils.logger import get_logger
from app.jobs.metrics import (
    JOBS_PROCESSED,
    JOBS_FAILED,
    JOBS_RETRIED,
    JOB_PROCESSING_DURATION,
    start_worker_metrics_server,
    update_worker_heartbeat,
    update_queue_size,
)

logger = get_logger("cloudlab.worker")

MAX_RETRIES = 3
METRICS_PORT = 9100
DEAD_LETTER_QUEUE_KEY = "cloudlab:jobs:dead_letter"
_SHUTDOWN_REQUESTED = False


def _handle_shutdown(signum, _frame):
    global _SHUTDOWN_REQUESTED
    _SHUTDOWN_REQUESTED = True
    logger.info("Graceful shutdown signal received by worker", extra={"signal": signum})


def process_deployment_task(payload: dict):
    from datetime import datetime, timezone
    from config.session import SessionLocal
    from app.models import DeploymentJob
    from app.services.deployment_engine import (
        execute_controlled_docker_deployment,
        make_log_entry,
    )

    deployment_job_id = payload.get("deployment_job_id")
    if not deployment_job_id:
        raise ValueError("Missing deployment_job_id in deployment worker payload.")

    db = SessionLocal()
    try:
        job = db.query(DeploymentJob).filter(DeploymentJob.id == deployment_job_id).first()
        if not job:
            raise ValueError(f"DeploymentJob #{deployment_job_id} not found in PostgreSQL.")

        if job.status in {"cancelled", "rejected"}:
            return {"status": "skipped", "reason": f"Deployment job #{deployment_job_id} was {job.status}."}

        if job.approved_at is None:
            raise PermissionError(f"DeploymentJob #{deployment_job_id} lacks explicit owner approval.")

        logs = list(job.logs or [])
        logs.append(
            make_log_entry(
                "INFO",
                "worker_started",
                "Background worker picked up deployment job from Redis queue.",
            )
        )
        job.status = "running"
        job.started_at = datetime.now(timezone.utc)
        job.logs = logs
        db.commit()

        def append_log(entry: dict):
            current_logs = list(job.logs or [])
            current_logs.append(entry)
            job.logs = current_logs
            db.commit()

        try:
            result = execute_controlled_docker_deployment(
                job_id=job.id,
                approved_spec=job.approved_spec or {},
                simulate_failure=bool(payload.get("simulate_failure", False)),
                on_log=append_log,
            )
            job.status = "succeeded"
            job.error_message = None
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
            return result
        except Exception as exec_err:
            err_logs = list(job.logs or [])
            err_logs.append(make_log_entry("ERROR", "failed", str(exec_err)))
            job.status = "failed"
            job.error_message = str(exec_err)
            job.completed_at = datetime.now(timezone.utc)
            job.logs = err_logs
            db.commit()
            raise
    finally:
        db.close()


def process_task(payload: dict):
    task_type = payload.get("task", "default")

    if task_type == "deploy_architecture":
        return process_deployment_task(payload)

    if task_type == "fail":
        raise ValueError("Simulated task failure for retry mechanism testing.")

    time.sleep(2)
    return {
        "status": "success",
        "processed_task": task_type,
        "message": f"Processed payload: {payload.get('message', 'No message')}"
    }


def start_worker():
    signal.signal(signal.SIGTERM, _handle_shutdown)
    signal.signal(signal.SIGINT, _handle_shutdown)

    start_worker_metrics_server(METRICS_PORT)
    update_queue_size(redis_client, JOB_QUEUE_KEY)
    logger.info(
        "Background worker started and listening for jobs",
        extra={"queue": JOB_QUEUE_KEY, "metrics_port": METRICS_PORT},
    )

    while not _SHUTDOWN_REQUESTED:
        try:
            update_worker_heartbeat()
            update_queue_size(redis_client, JOB_QUEUE_KEY)

            result = redis_client.blpop(JOB_QUEUE_KEY, timeout=5)
            update_worker_heartbeat()
            update_queue_size(redis_client, JOB_QUEUE_KEY)

            if not result:
                continue

            _, job_id = result
            job = get_job(job_id)

            if not job:
                logger.warning("Job ID popped from queue but metadata not found", extra={"job_id": job_id})
                continue

            attempt_num = job["attempts"] + 1
            logger.info(
                "Processing background job",
                extra={"job_id": job_id, "attempt": attempt_num, "task": job["payload"].get("task")}
            )

            update_job(job_id, status="processing", attempts=attempt_num)

            exec_start = time.perf_counter()
            try:
                task_result = process_task(job["payload"])
                duration = time.perf_counter() - exec_start
                JOB_PROCESSING_DURATION.observe(duration)
                JOBS_PROCESSED.inc()

                update_job(
                    job_id,
                    status="completed",
                    result=task_result,
                    error=None
                )
                logger.info(
                    "Background job completed successfully",
                    extra={"job_id": job_id, "attempt": attempt_num, "duration_seconds": round(duration, 4)}
                )

            except Exception as e:
                duration = time.perf_counter() - exec_start
                JOB_PROCESSING_DURATION.observe(duration)
                error_msg = str(e)

                if attempt_num < MAX_RETRIES:
                    JOBS_RETRIED.inc()
                    logger.warning(
                        "Background job failed, re-queueing for retry",
                        extra={
                            "job_id": job_id,
                            "attempt": attempt_num,
                            "max_retries": MAX_RETRIES,
                            "error": error_msg
                        }
                    )
                    update_job(job_id, status="retry", error=error_msg)
                    redis_client.rpush(JOB_QUEUE_KEY, job_id)
                else:
                    JOBS_FAILED.inc()
                    logger.error(
                        "Background job failed permanently after max retries",
                        extra={
                            "job_id": job_id,
                            "attempt": attempt_num,
                            "max_retries": MAX_RETRIES,
                            "error": error_msg
                        }
                    )
                    update_job(job_id, status="failed", error=error_msg)
                    redis_client.rpush(DEAD_LETTER_QUEUE_KEY, job_id)

            finally:
                update_queue_size(redis_client, JOB_QUEUE_KEY)
                update_worker_heartbeat()

        except redis.exceptions.TimeoutError:
            update_worker_heartbeat()
            continue
        except Exception as err:
            logger.error("Worker loop encountered an unexpected error", extra={"error": str(err)})
            time.sleep(1)

    logger.info("Background worker exited cleanly")


if __name__ == "__main__":
    start_worker()
