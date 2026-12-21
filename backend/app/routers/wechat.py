"""WeChat authentication without creating duplicate learning accounts."""
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import Learner, WechatIdentity
from ..services.auth import ensure_auth_configured, token_claims
from ..services.rate_limit import enforce_auth_rate_limit
from .auth import auth_result
from .common import bearer

router = APIRouter(prefix="/api/auth/wechat", tags=["微信小程序认证"])


class WechatCodeIn(BaseModel):
    code: str = Field(min_length=1, max_length=256, pattern=r"^\S+$")


async def exchange_code(code: str) -> str:
    if not settings.wechat_app_id or not settings.wechat_app_secret:
        raise HTTPException(status_code=503, detail="微信登录尚未配置，请使用邮箱登录")
    try:
        async with httpx.AsyncClient(timeout=10, follow_redirects=False) as client:
            response = await client.get(
                "https://api.weixin.qq.com/sns/jscode2session",
                params={"appid": settings.wechat_app_id, "secret": settings.wechat_app_secret,
                        "js_code": code, "grant_type": "authorization_code"},
            )
        response.raise_for_status()
        result = response.json()
        if not isinstance(result, dict):
            raise ValueError("invalid response")
    except (httpx.HTTPError, ValueError):
        # Do not log a request URL or raw upstream exception: both can contain the secret.
        raise HTTPException(status_code=503, detail="微信登录服务暂不可用，请稍后重试") from None
    if result.get("errcode") not in (None, 0):
        raise HTTPException(status_code=400, detail="微信登录凭证已失效，请重新授权")
    openid = result.get("openid")
    if not isinstance(openid, str) or not 1 <= len(openid) <= 128:
        raise HTTPException(status_code=503, detail="微信登录服务返回异常，请稍后重试")
    return openid


@router.post("/login")
async def login(payload: WechatCodeIn, request: Request, db: Session = Depends(get_db)):
    ensure_auth_configured()
    enforce_auth_rate_limit(db, action="wechat_login", identity=request.client.host if request.client else "unknown", maximum=10)
    openid = await exchange_code(payload.code)
    identity = db.execute(select(WechatIdentity).where(
        WechatIdentity.appid == settings.wechat_app_id, WechatIdentity.openid == openid,
    )).scalar_one_or_none()
    if identity is None:
        raise HTTPException(status_code=409, detail="微信尚未绑定，请先使用邮箱登录并在我的页面绑定微信")
    learner = db.get(Learner, identity.learner_id)
    if learner is None:
        raise HTTPException(status_code=401, detail="账号不存在，请重新登录")
    return auth_result(learner)


@router.post("/bind")
async def bind(
    payload: WechatCodeIn,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
):
    # Binding must NEVER inherit the local development demo-identity fallback.
    if credentials is None:
        raise HTTPException(status_code=401, detail="请先使用邮箱登录")
    learner_id, version = token_claims(credentials.credentials)
    learner = db.get(Learner, learner_id)
    if learner is None or learner.auth_version != version:
        raise HTTPException(status_code=401, detail="登录已失效，请重新登录")
    enforce_auth_rate_limit(db, action="wechat_bind", identity=learner.learner_no, maximum=10)
    openid = await exchange_code(payload.code)
    matches = db.execute(select(WechatIdentity).where(
        WechatIdentity.appid == settings.wechat_app_id,
        or_(WechatIdentity.openid == openid, WechatIdentity.learner_id == learner.id),
    )).scalars().all()
    if matches:
        if len(matches) == 1 and matches[0].openid == openid and matches[0].learner_id == learner.id:
            return {"message": "微信已绑定", "learner_no": learner.learner_no}
        raise HTTPException(status_code=409, detail="该微信或学习账号已存在绑定，请勿重复绑定其他账号")
    db.add(WechatIdentity(appid=settings.wechat_app_id, openid=openid, learner_id=learner.id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="绑定发生冲突，请重新登录后检查绑定状态") from None
    return {"message": "微信绑定成功", "learner_no": learner.learner_no}
