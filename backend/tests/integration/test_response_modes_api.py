from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.models import SpeakingTurn
from app.routers import speaking


def create(client, headers=None):
    return client.post("/api/speaking/sessions", json={"scenario_code": "free", "difficulty": "beginner"}, headers=headers).json()["session_no"]


def post(client, session, **kwargs):
    return client.post(f"/api/speaking/sessions/{session}/turns", json={"content": "改革开放", **kwargs})


def test_precise_cache_append_regeneration_expiry_and_config(client, db_session, monkeypatch):
    calls = []

    async def stream(messages, max_tokens=None):
        calls.append(messages)
        assert len(messages) == 2  # no past context, even when the session grows
        assert max_tokens == 128
        yield "```markdown\nreform and opening-up\n```"

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", stream)
    session = create(client)
    assert '"cache_hit": false' in post(client, session).text
    assert '"cache_hit": true' in post(client, session).text
    assert len(calls) == 1
    assert '"cache_hit": false' in post(client, session, regenerate=True).text
    assert len(calls) == 2
    turns = client.get(f"/api/speaking/sessions/{session}").json()["turns"]
    assert len(turns) == 6 and turns[3]["cache_hit"] is True
    assert turns[1]["content"] == "reform and opening-up"
    monkeypatch.setattr(speaking, "configured", lambda: False)
    assert '"cache_hit": true' in post(client, create(client)).text
    for turn in db_session.scalars(select(SpeakingTurn).where(SpeakingTurn.cache_hit.is_(False))):
        turn.created_at = datetime.now(timezone.utc) - timedelta(days=31)
    db_session.commit()
    assert post(client, create(client)).status_code == 503


def test_cache_is_owner_scoped_and_state_protected(client, monkeypatch):
    count = 0

    async def stream(messages, max_tokens=None):
        nonlocal count
        count += 1
        yield "reform and opening-up"

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", stream)
    original = create(client)
    assert '"complete"' in post(client, original).text
    account = client.post("/api/auth/register", json={"email": "mode-isolation@example.com", "password": "password-123", "display_name": "隔离测试"}).json()
    headers = {"Authorization": "Bearer " + account["access_token"]}
    other = create(client, headers)
    result = client.post(f"/api/speaking/sessions/{other}/turns", json={"content": "改革开放"}, headers=headers)
    assert '"cache_hit": false' in result.text and count == 2
    denied = client.post(f"/api/speaking/sessions/{original}/turns", json={"content": "改革开放"}, headers=headers)
    assert denied.status_code == 404


def test_failure_not_cached_mode_language_and_context(client, monkeypatch):
    calls = []

    async def stream(messages, max_tokens=None):
        calls.append(messages)
        if max_tokens == 128:
            yield "### invalid"
        else:
            assert "中文释义" in messages[0]["content"]
            yield "### 对话回应\nIt means reform and opening-up.\n### 中文释义\n指改革开放。\n### 表达建议\n- 可用于政策话题。"

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", stream)
    session = create(client)
    assert '"error"' in post(client, session).text
    assert '"error"' in post(client, session).text
    assert len(calls) == 2
    assert len(client.get(f"/api/speaking/sessions/{session}").json()["turns"]) == 1
    assert '"complete"' in post(client, session, response_mode="learning").text
    assert sum(message["role"] == "user" for message in calls[-1]) == 1
    assert '"cache_hit": false' in post(client, session, response_mode="learning").text
    assert len(calls[-1]) == 4
    assert post(client, session, response_mode="wrong").status_code == 422
