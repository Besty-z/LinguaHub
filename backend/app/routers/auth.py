from datetime import datetime, timedelta, timezone
import logging
import smtplib

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..db import get_db
from ..config import settings
from ..models import Learner, PasswordResetToken
from ..schemas import (
    AuthOut,
    LoginIn,
    PasswordResetConfirmIn,
    PasswordResetRequestIn,
    PasswordResetRequestOut,
    RegisterIn,
)
from ..services.auth import (
    ensure_auth_configured,
    hash_password,
    issue_token,
    new_reset_token,
    reset_token_hash,
    verify_password,
)
from ..services.mail import send_password_reset_email, smtp_ready
from ..services.numbering import next_learner_no
from ..services.rate_limit import enforce_auth_rate_limit

router = APIRouter(prefix="/api/auth", tags=["账号认证"])
logger = logging.getLogger(__name__)
RESET_LIFETIME = timedelta(minutes=30)
RESET_MESSAGE = "如果该邮箱已注册，我们会发送密码重置说明"


def auth_result(learner: Learner) -> dict[str, str]:
    return {
        "access_token": issue_token(learner.id, learner.auth_version),
        "token_type": "bearer",
        "learner_no": learner.learner_no,
        "display_name": learner.display_name,
        "email": learner.email or "",
    }


@router.post("/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterIn, request: Request, db: Session = Depends(get_db)
) -> dict[str, str]:
    ensure_auth_configured()
    enforce_auth_rate_limit(db, action="register", identity=request.client.host if request.client else "unknown", maximum=5)
    existing = db.execute(select(Learner.id).where(Learner.email == payload.email)).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status_code=409, detail="该邮箱已注册，请直接登录")
    salt, password_hash = hash_password(payload.password)
    learner = Learner(
        learner_no=next_learner_no(db),
        display_name=payload.display_name,
        email=payload.email,
        password_salt=salt,
        password_hash=password_hash,
    )
    db.add(learner)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint_name = getattr(getattr(exc.orig, "diag", None), "constraint_name", None)
        if constraint_name == "ux_learners_email":
            raise HTTPException(status_code=409, detail="该邮箱已注册，请直接登录") from exc
        raise HTTPException(status_code=500, detail="账号创建失败，请稍后重试") from exc
    db.refresh(learner)
    return auth_result(learner)


@router.post("/login", response_model=AuthOut)
def login(payload: LoginIn, request: Request, db: Session = Depends(get_db)) -> dict[str, str]:
    ensure_auth_configured()
    enforce_auth_rate_limit(db, action="login", identity=request.client.host if request.client else "unknown", maximum=10)
    email = payload.email.strip().lower()
    learner = db.execute(select(Learner).where(Learner.email == email)).scalar_one_or_none()
    if (
        learner is None
        or learner.password_salt is None
        or learner.password_hash is None
        or not verify_password(payload.password, learner.password_salt, learner.password_hash)
    ):
        raise HTTPException(status_code=401, detail="邮箱或密码错误")
    return auth_result(learner)


@router.post("/password-reset/request", response_model=PasswordResetRequestOut)
def request_password_reset(
    payload: PasswordResetRequestIn,
    request: Request,
    db: Session = Depends(get_db),
) -> dict[str, str | None]:
    ensure_auth_configured()
    enforce_auth_rate_limit(db, action="password_reset", identity=request.client.host if request.client else "unknown", maximum=5)
    is_development = settings.app_environment.lower() in {"development", "dev", "test"}
    if not is_development and not smtp_ready():
        raise HTTPException(status_code=503, detail="密码找回邮件服务尚未配置")

    learner = db.execute(select(Learner).where(Learner.email == payload.email)).scalar_one_or_none()
    result: dict[str, str | None] = {"message": RESET_MESSAGE, "debug_token": None}
    if learner is None:
        return result

    raw_token, token_hash = new_reset_token()
    now = datetime.now(timezone.utc)
    db.execute(
        delete(PasswordResetToken).where(
            PasswordResetToken.learner_id == learner.id,
            PasswordResetToken.used_at.is_(None),
        )
    )
    db.add(
        PasswordResetToken(
            token_hash=token_hash,
            learner_id=learner.id,
            expires_at=now + RESET_LIFETIME,
        )
    )
    db.commit()

    if is_development:
        result["debug_token"] = raw_token
    else:
        reset_url = f"{settings.frontend_base_url.rstrip('/')}/forgot-password?token={raw_token}"
        try:
            send_password_reset_email(learner.email or payload.email, reset_url)
        except (OSError, smtplib.SMTPException):
            logger.exception("Password reset email delivery failed")
            db.execute(
                delete(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
            )
            db.commit()
            return result
    return result


@router.post("/password-reset/confirm")
def confirm_password_reset(
    payload: PasswordResetConfirmIn,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    token_row = db.execute(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == reset_token_hash(payload.token),
            PasswordResetToken.used_at.is_(None),
        )
    ).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if token_row is None or token_row.expires_at <= now:
        raise HTTPException(status_code=400, detail="重置链接已失效，请重新申请")

    learner = db.get(Learner, token_row.learner_id)
    if learner is None:
        raise HTTPException(status_code=400, detail="重置链接已失效，请重新申请")
    salt, digest = hash_password(payload.new_password)
    learner.password_salt = salt
    learner.password_hash = digest
    learner.auth_version += 1
    token_row.used_at = now
    db.execute(
        update(PasswordResetToken)
        .where(
            PasswordResetToken.learner_id == learner.id,
            PasswordResetToken.id != token_row.id,
            PasswordResetToken.used_at.is_(None),
        )
        .values(used_at=now)
    )
    db.commit()
    return {"message": "密码已重置，请使用新密码登录"}
