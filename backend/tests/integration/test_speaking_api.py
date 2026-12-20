from collections.abc import AsyncIterator
import json

from app.routers import speaking


def test_create_and_read_speaking_session(client):
    created = client.post(
        "/api/speaking/sessions",
        json={"scenario_code": "daily", "difficulty": "beginner", "exam_track": "CET6"},
    )
    assert created.status_code == 200
    session = created.json()
    assert session["session_no"].startswith("SPS-")
    assert session["status"] == "in_progress"

    history = client.get("/api/speaking/sessions")
    assert history.status_code == 200
    assert any(item["session_no"] == session["session_no"] for item in history.json())

    detail = client.get(f"/api/speaking/sessions/{session['session_no']}")
    assert detail.status_code == 200
    assert detail.json()["scenario_label"] == "日常交流"
    assert detail.json()["turns"] == []


def test_unconfigured_ai_returns_clear_error(client, monkeypatch):
    session = client.post(
        "/api/speaking/sessions",
        json={"scenario_code": "free", "difficulty": "intermediate"},
    ).json()
    monkeypatch.setattr(speaking, "configured", lambda: False)
    response = client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns",
        json={"content": "Hello"},
    )
    assert response.status_code == 503
    assert response.json()["detail"] == "AI 口语服务尚未配置，请联系管理员"


def test_streamed_turn_and_summary_are_saved(client, monkeypatch):
    async def fake_stream(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield "### 对话回应\n"
        yield "That sounds interesting.\n### 表达建议\n- Try **I went**."

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", fake_stream)
    session = client.post(
        "/api/speaking/sessions",
        json={"scenario_code": "travel", "difficulty": "beginner"},
    ).json()

    turn = client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns",
        json={"content": "I go to Paris last year."},
    )
    assert turn.status_code == 200
    assert turn.headers["content-type"].startswith("text/event-stream")
    assert '"type": "delta"' in turn.text
    assert '"type": "complete"' in turn.text

    summary = client.post(f"/api/speaking/sessions/{session['session_no']}/summary")
    assert summary.status_code == 200
    assert '"type": "complete"' in summary.text

    detail = client.get(f"/api/speaking/sessions/{session['session_no']}").json()
    assert [item["speaker"] for item in detail["turns"]] == ["learner", "assistant"]
    assert detail["status"] == "completed"
    assert {item["feedback_type"] for item in detail["feedback"]} == {"turn_suggestion", "session_summary"}


def test_empty_speaking_message_rejected(client):
    response = client.post(
        "/api/speaking/sessions/unknown/turns",
        json={"content": "   "},
    )
    assert response.status_code == 422


def test_formative_score_requires_completed_session_and_is_persisted(client, monkeypatch):
    async def fake_stream(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield json.dumps(
            {
                "task_completion": {"score": 4, "evidence": "回答切题并提供了例子。"},
                "vocabulary": {"score": 3, "evidence": "词汇准确但变化较少。"},
                "grammar": {"score": 4, "evidence": "句子基本准确。"},
                "coherence": {"score": 4, "evidence": "表达顺序清楚。"},
                "strengths": ["回答完整。"],
                "improvements": ["尝试加入连接词。"],
                "sample_notice": "仅依据文字记录，不评价发音。",
            },
            ensure_ascii=False,
        )

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", fake_stream)
    session = client.post(
        "/api/speaking/sessions",
        json={"scenario_code": "ielts_topic", "difficulty": "intermediate", "exam_track": "IELTS"},
    ).json()
    unfinished = client.post(f"/api/speaking/sessions/{session['session_no']}/score")
    assert unfinished.status_code == 409
    assert unfinished.json()["detail"] == "请先结束本次练习，再生成评分"

    async def fake_dialogue(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield "### 对话回应\nPlease tell me more.\n### 表达建议\n表达清晰。"

    monkeypatch.setattr(speaking, "stream_chat", fake_dialogue)
    client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns",
        json={"content": "I went to the library yesterday and studied with my friend."},
    )
    client.post(f"/api/speaking/sessions/{session['session_no']}/summary")

    monkeypatch.setattr(speaking, "stream_chat", fake_stream)
    scored = client.post(f"/api/speaking/sessions/{session['session_no']}/score")
    assert scored.status_code == 200
    assert '"type": "complete"' in scored.text
    detail = client.get(f"/api/speaking/sessions/{session['session_no']}").json()
    score = next(item for item in detail["feedback"] if item["feedback_type"] == "formative_score")
    assert score["prompt_version"] == "speaking-formative-score-v1"
    assert json.loads(score["content"])["total"] == 15


def test_score_requires_configured_ai(client, monkeypatch):
    session = client.post(
        "/api/speaking/sessions",
        json={"scenario_code": "daily", "difficulty": "beginner"},
    ).json()
    monkeypatch.setattr(speaking, "configured", lambda: False)
    response = client.post(f"/api/speaking/sessions/{session['session_no']}/score")
    assert response.status_code == 503
    assert response.json()["detail"] == "AI 口语服务尚未配置，请联系管理员"
