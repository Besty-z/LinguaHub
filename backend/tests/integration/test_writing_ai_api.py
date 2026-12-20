from collections.abc import AsyncIterator
import json

from sqlalchemy import select

from app.models import WritingAiScoreRecord
from app.routers import practice


SCORE = {
    "content": {"score": 4, "evidence": "切题并给出例子。", "suggestion": "补充细节。"},
    "vocabulary": {"score": 3, "evidence": "用词基本准确。", "suggestion": "减少重复词。"},
    "grammar": {"score": 4, "evidence": "语法基本准确。", "suggestion": "检查时态。"},
    "structure": {"score": 5, "evidence": "逻辑清楚。", "suggestion": "保持衔接。"},
    "strengths": ["表达清晰。"],
    "improvements": ["加入更多细节。"],
}


def _make_attempt(client):
    question = client.get(
        "/api/practice/questions", params={"skill": "writing", "exam_track": "CET6"}
    ).json()[0]
    attempt = client.post(
        f"/api/practice/questions/{question['question_no']}/attempts",
        json={"answer": "Last year I visited a small town with my family. It was memorable because we met kind local people."},
    ).json()
    return question, attempt


def test_writing_ai_score_is_appended_and_scoped_to_attempt(client, db_session, monkeypatch):
    async def fake_stream(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield json.dumps(SCORE, ensure_ascii=False)

    monkeypatch.setattr(practice.speaking_ai, "configured", lambda: True)
    monkeypatch.setattr(practice.speaking_ai, "stream_chat", fake_stream)
    question, attempt = _make_attempt(client)
    path = f"/api/practice/attempts/{attempt['attempt_no']}/ai-score"

    first = client.post(path)
    assert first.status_code == 200
    events = [json.loads(frame[6:]) for frame in first.text.strip().split("\n\n")]
    result = events[-1]["result"]
    assert events[-1]["type"] == "complete"
    assert result["score_no"].startswith("WRF-")
    assert result["total_score"] == question["score_value"] * 0.8

    second = client.post(path)
    assert second.status_code == 200
    history = client.get(f"/api/practice/attempts/{attempt['attempt_no']}/ai-scores").json()
    assert len(history) == 2
    assert history[0]["score_no"] != history[1]["score_no"]
    records = db_session.execute(select(WritingAiScoreRecord)).scalars().all()
    assert len(records) == 2


def test_writing_ai_score_failure_does_not_persist(client, db_session, monkeypatch):
    async def fake_stream(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield "not valid json"

    monkeypatch.setattr(practice.speaking_ai, "configured", lambda: True)
    monkeypatch.setattr(practice.speaking_ai, "stream_chat", fake_stream)
    _, attempt = _make_attempt(client)
    response = client.post(f"/api/practice/attempts/{attempt['attempt_no']}/ai-score")
    assert '"type": "error"' in response.text
    assert "未保存" in response.text
    assert db_session.execute(select(WritingAiScoreRecord)).scalars().all() == []


def test_writing_ai_score_rejects_unconfigured_empty_and_missing_attempt(client, monkeypatch):
    question, attempt = _make_attempt(client)
    monkeypatch.setattr(practice.speaking_ai, "configured", lambda: False)
    unavailable = client.post(f"/api/practice/attempts/{attempt['attempt_no']}/ai-score")
    assert unavailable.status_code == 503
    assert "尚未配置" in unavailable.json()["detail"]

    missing = client.get("/api/practice/attempts/PRA-2099-0001/ai-scores")
    assert missing.status_code == 404

    blank = client.post(
        f"/api/practice/questions/{question['question_no']}/attempts", json={"answer": "   "}
    ).json()
    monkeypatch.setattr(practice.speaking_ai, "configured", lambda: True)
    empty_score = client.post(f"/api/practice/attempts/{blank['attempt_no']}/ai-score")
    assert empty_score.status_code == 400
    assert "为空" in empty_score.json()["detail"]
