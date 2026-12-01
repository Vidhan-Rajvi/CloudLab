from fastapi import HTTPException, Request, status
from config.redis import redis_client

RATE_LIMIT = 10
RATE_WINDOW = 60


def enforce_rate_limit(request: Request, scope: str = "general", limit: int = RATE_LIMIT, window: int = RATE_WINDOW) -> bool:
    client_ip = request.client.host if request.client else "unknown"
    redis_key = f"rate_limit:{scope}:{client_ip}"

    try:
        current_count = redis_client.incr(redis_key)
        if current_count == 1:
            redis_client.expire(redis_key, window)

        if current_count > limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
                headers={"Retry-After": str(window)},
            )
    except HTTPException:
        raise
    except Exception:
        # Fail-open if Redis is temporarily unreachable so core API stays available
        return True

    return True


def check_rate_limit(request: Request):
    return enforce_rate_limit(request, scope="general", limit=RATE_LIMIT, window=RATE_WINDOW)


def check_auth_rate_limit(request: Request):
    return enforce_rate_limit(request, scope="auth", limit=15, window=60)
