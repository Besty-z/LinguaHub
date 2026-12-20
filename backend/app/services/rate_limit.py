import hashlib
import hmac
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import case, delete
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from ..models import AuthRateLimit
from ..config import settings

WINDOW = timedelta(minutes=15)
RATE_LIMIT_MESSAGE = "操作太频繁，请 15 分钟后再试"


def enforce_auth_rate_limit(
    db: Session, *, action: str, identity: str, maximum: int
) -> None:
    """Atomically count auth requests in PostgreSQL so all app workers share limits."""
    now = datetime.now(timezone.utc)
    bucket_hash = hmac.new(
        settings.auth_secret.encode(), identity.encode("utf-8", errors="replace"), hashlib.sha256
    ).hexdigest()
    reset_before = now - WINDOW
    db.execute(
        delete(AuthRateLimit).where(
            AuthRateLimit.window_started_at < now - timedelta(days=1)
        )
    )
    statement = insert(AuthRateLimit).values(
        action=action,
        bucket_hash=bucket_hash,
        window_started_at=now,
        request_count=1,
    )
    count = db.execute(
        statement.on_conflict_do_update(
            index_elements=[AuthRateLimit.action, AuthRateLimit.bucket_hash],
            set_={
                "window_started_at": case(
                    (AuthRateLimit.window_started_at <= reset_before, now),
                    else_=AuthRateLimit.window_started_at,
                ),
                "request_count": case(
                    (AuthRateLimit.window_started_at <= reset_before, 1),
                    else_=AuthRateLimit.request_count + 1,
                ),
            },
        ).returning(AuthRateLimit.request_count)
    ).scalar_one()
    db.commit()
    if count > maximum:
        raise HTTPException(status_code=429, detail=RATE_LIMIT_MESSAGE)
