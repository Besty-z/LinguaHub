"""Real PostgreSQL tests; only the external WeChat exchange is stubbed."""
import asyncio

import httpx
import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from app.config import settings
from app.models import WechatIdentity
from app.routers import wechat


def account(client, name):
    response = client.post("/api/auth/register", json={
        "email": f"{name}@mini.example", "password": "testpass123", "display_name": name,
    })
    assert response.status_code == 201
    result = response.json()
    return {"Authorization": f"Bearer {result['access_token']}"}, result


def external(monkeypatch, openid="openid-one"):
    monkeypatch.setattr(settings, "wechat_app_id", "wx-test")

    async def exchange(code):
        return openid

    monkeypatch.setattr(wechat, "exchange_code", exchange)


def test_bind_requires_actual_token_even_in_development(client):
    assert client.post("/api/auth/wechat/bind", json={"code": "code"}).status_code == 401


def test_unconfigured_returns_safe_message(client, monkeypatch):
    monkeypatch.setattr(settings, "wechat_app_secret", "")
    result = client.post("/api/auth/wechat/login", json={"code": "once"})
    assert result.status_code == 503
    assert result.json()["detail"] == "微信登录尚未配置，请使用邮箱登录"


def test_unbound_does_not_create_account(client, monkeypatch, db_session):
    external(monkeypatch)
    result = client.post("/api/auth/wechat/login", json={"code": "once"})
    assert result.status_code == 409
    assert db_session.scalar(select(func.count()).select_from(WechatIdentity)) == 0


def test_bind_idempotent_and_login_reuses_learner(client, monkeypatch, db_session):
    external(monkeypatch)
    headers, original = account(client, "mini-a")
    for _ in range(2):
        assert client.post("/api/auth/wechat/bind", json={"code": "new-code"}, headers=headers).status_code == 200
    assert db_session.scalar(select(func.count()).select_from(WechatIdentity)) == 1
    result = client.post("/api/auth/wechat/login", json={"code": "fresh-code"})
    assert result.status_code == 200
    assert result.json()["learner_no"] == original["learner_no"]
    me = client.get("/api/me", headers={"Authorization": f"Bearer {result.json()['access_token']}"})
    assert me.json()["learner_no"] == original["learner_no"]


def test_cannot_steal_wechat_or_replace_binding(client, monkeypatch):
    external(monkeypatch)
    first, _ = account(client, "mini-first")
    second, _ = account(client, "mini-second")
    assert client.post("/api/auth/wechat/bind", json={"code": "one"}, headers=first).status_code == 200
    assert client.post("/api/auth/wechat/bind", json={"code": "two"}, headers=second).status_code == 409
    external(monkeypatch, "openid-two")
    assert client.post("/api/auth/wechat/bind", json={"code": "three"}, headers=first).status_code == 409


def test_invalid_code_and_expired_token(client):
    assert client.post("/api/auth/wechat/login", json={"code": " "}).status_code == 422
    assert client.post("/api/auth/wechat/bind", json={"code": "ok"}, headers={"Authorization": "Bearer invalid"}).status_code == 401


@pytest.mark.parametrize('upstream,expected', [
    ({'errcode': 40029, 'errmsg': 'secret-upstream'}, 400),
    ({'openid': ''}, 503),
    ([], 503),
    ({'openid': 'x' * 129}, 503),
])
def test_external_exchange_rejects_bad_response_without_leaking(monkeypatch, upstream, expected):
    monkeypatch.setattr(settings, 'wechat_app_id', 'wx-test')
    monkeypatch.setattr(settings, 'wechat_app_secret', 'secret-never-log')
    original = httpx.AsyncClient

    def fake_client(**kwargs):
        def handler(request):
            assert request.url.host == 'api.weixin.qq.com'
            assert request.url.params['grant_type'] == 'authorization_code'
            return httpx.Response(200, json=upstream)
        return original(transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(wechat.httpx, 'AsyncClient', fake_client)
    with pytest.raises(HTTPException) as error:
        asyncio.run(wechat.exchange_code('one-time'))
    assert error.value.status_code == expected
    assert 'secret' not in error.value.detail


def test_seeded_mini_account_is_a_real_learner(client):
    response = client.post('/api/auth/login', json={'email': 'mini@demo.local', 'password': 'mini-demo-1234'})
    assert response.status_code == 200
    assert response.json()['learner_no'] == 'LRN-2026-0001'
