import base64
import hashlib
import hmac
import json
import secrets
import time

from fastapi import HTTPException

from ..config import settings

PASSWORD_ITERATIONS = 310_000
TOKEN_TTL_SECONDS = 60 * 60 * 24


def ensure_auth_configured() -> None:
    if settings.app_environment.lower() not in {"development", "dev", "test"} and (settings.auth_secret == "local-development-only-change-me" or len(settings.auth_secret) < 32):
        raise HTTPException(status_code=503, detail="生产环境尚未配置认证密钥")


def hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode(), bytes.fromhex(salt), PASSWORD_ITERATIONS
    ).hex()
    return salt, digest


def verify_password(password: str, salt: str, expected_hash: str) -> bool:
    _, actual = hash_password(password, salt)
    return hmac.compare_digest(actual, expected_hash)


def new_reset_token() -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    return token, hashlib.sha256(token.encode()).hexdigest()


def reset_token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def issue_token(learner_id: int, auth_version: int = 0) -> str:
    ensure_auth_configured()
    payload = json.dumps(
        {"sub": learner_id, "ver": auth_version, "exp": int(time.time()) + TOKEN_TTL_SECONDS},
        separators=(",", ":"),
    ).encode()
    encoded = base64.urlsafe_b64encode(payload).rstrip(b"=").decode()
    signature = hmac.new(settings.auth_secret.encode(), encoded.encode(), hashlib.sha256).digest()
    return f"{encoded}.{base64.urlsafe_b64encode(signature).rstrip(b'=').decode()}"


def token_claims(token: str) -> tuple[int, int]:
    try:
        encoded, signature = token.split(".", 1)
        expected = hmac.new(settings.auth_secret.encode(), encoded.encode(), hashlib.sha256).digest()
        actual = base64.urlsafe_b64decode(signature + "=" * (-len(signature) % 4))
        if not hmac.compare_digest(actual, expected):
            raise ValueError("signature")
        payload = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
        data = json.loads(payload)
        if int(data["exp"]) <= int(time.time()):
            raise ValueError("expired")
        return int(data["sub"]), int(data.get("ver", 0))
    except (ValueError, KeyError, TypeError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise HTTPException(status_code=401, detail="登录已失效，请重新登录") from exc


def token_learner_id(token: str) -> int:
    return token_claims(token)[0]
