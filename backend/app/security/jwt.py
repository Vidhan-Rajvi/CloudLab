import os
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import uuid4
from jose import JWTError, jwt
from app.security.token_store import is_token_revoked

DEFAULT_DEV_SECRET = "SUPER_SECRET_CLOUDLAB_KEY_CHANGE_IN_PRODUCTION"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))


def resolve_jwt_secret() -> str:
    env = (os.getenv("CLOUDLAB_ENV") or os.getenv("ENVIRONMENT") or "development").strip().lower()
    configured = os.getenv("JWT_SECRET_KEY", "").strip()

    if env in {"prod", "production"}:
        if not configured or configured == DEFAULT_DEV_SECRET or len(configured) < 32:
            raise RuntimeError(
                "JWT_SECRET_KEY must be set to a strong secret (>= 32 characters) in production."
            )
        return configured

    return configured or DEFAULT_DEV_SECRET


SECRET_KEY = resolve_jwt_secret()


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()

    jti = str(uuid4())
    to_encode["jti"] = jti

    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode["iat"] = now
    to_encode["exp"] = expire

    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def verify_access_token(token: str) -> Optional[dict]:
    if not token or not isinstance(token, str):
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        jti = payload.get("jti")
        if not jti:
            return None
        if is_token_revoked(jti):
            return None
        return payload
    except JWTError:
        return None
