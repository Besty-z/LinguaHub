from collections.abc import AsyncIterator
import json
import io
import wave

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


def test_history_has_title_preview_and_owner_scoped_search(client, monkeypatch):
    async def fake_stream(_messages: list[dict[str, str]], max_tokens=None) -> AsyncIterator[str]:
        yield "Try saying: I enjoy hiking in the mountains."

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", fake_stream)
    session = client.post(
        "/api/speaking/sessions",
        json={"scenario_code": "free", "difficulty": "intermediate"},
    ).json()
    response = client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns",
        json={"content": "How can I describe my hiking weekend?", "response_mode": "agent"},
    )
    assert response.status_code == 200

    history = client.get("/api/speaking/sessions?q=hiking&limit=30")
    assert history.status_code == 200
    item = next(row for row in history.json() if row["session_no"] == session["session_no"])
    assert item["display_title"] == "How can I describe my hiking weekend?"
    assert "I enjoy hiking" in item["preview"]
    assert "hiking" in item["match_excerpt"].lower()
    assert client.get("/api/speaking/sessions?q=term-that-does-not-exist").json() == []


def test_default_chat_mode_is_general_agent_without_exam_context(client, monkeypatch):
    captured: list[dict[str, str]] = []

    async def fake_stream(messages: list[dict[str, str]], max_tokens=None) -> AsyncIterator[str]:
        captured.extend(messages)
        yield "Sounds like a lovely weekend. What did you enjoy most?"

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", fake_stream)
    session = client.post(
        "/api/speaking/sessions",
        json={"scenario_code": "free", "difficulty": "intermediate", "exam_track": None},
    ).json()
    response = client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns",
        json={"content": "Let's talk about my weekend.", "response_mode": "agent"},
    )

    assert response.status_code == 200
    assert '"type": "complete"' in response.text
    assert "Do not force a translation" in captured[0]["content"]
    assert "exam context" not in captured[0]["content"].lower()
    detail = client.get(f"/api/speaking/sessions/{session['session_no']}").json()
    assert detail["turns"][0]["response_mode"] == "agent"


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
    assert response.json()["detail"] == "AI 助手尚未配置，请联系管理员"


def test_streamed_turn_and_summary_are_saved(client, monkeypatch):
    async def fake_stream(_messages: list[dict[str, str]], max_tokens=None) -> AsyncIterator[str]:
        yield "去年我"
        yield "去了巴黎。"

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", fake_stream)
    session = client.post(
        "/api/speaking/sessions",
        json={"scenario_code": "travel", "difficulty": "beginner"},
    ).json()

    turn = client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns",
        json={"content": "I go to Paris last year.", "input_source": "confirmed_asr_transcript"},
    )
    assert turn.status_code == 200
    assert turn.headers["content-type"].startswith("text/event-stream")
    assert '"type": "delta"' in turn.text
    assert '"type": "complete"' in turn.text

    async def fake_summary(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield "### 表达亮点\n用词清楚。\n### 待改进点\n- 注意时态。\n### 建议复习表达\n- I went there."

    monkeypatch.setattr(speaking, "stream_chat", fake_summary)

    async def fake_summary(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield "### 表达亮点\n叙述清楚。\n### 待改进点\n- 增加细节。\n### 建议复习表达\n- I went there last year."

    monkeypatch.setattr(speaking, "stream_chat", fake_summary)
    summary = client.post(f"/api/speaking/sessions/{session['session_no']}/summary")
    assert summary.status_code == 200
    assert '"type": "complete"' in summary.text

    detail = client.get(f"/api/speaking/sessions/{session['session_no']}").json()
    assert [item["speaker"] for item in detail["turns"]] == ["learner", "assistant"]
    assert detail["turns"][0]["input_source"] == "confirmed_asr_transcript"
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

    async def fake_dialogue(_messages: list[dict[str, str]], max_tokens=None) -> AsyncIterator[str]:
        yield "昨天我和朋友去图书馆学习。"

    monkeypatch.setattr(speaking, "stream_chat", fake_dialogue)
    client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns",
        json={"content": "I went to the library yesterday and studied with my friend."},
    )
    async def fake_summary(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield "### 表达亮点\n回答切题。\n### 待改进点\n- 增加细节。\n### 建议复习表达\n- I went there."

    monkeypatch.setattr(speaking, "stream_chat", fake_summary)
    async def fake_summary(_messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield "### 表达亮点\n叙述清楚。\n### 待改进点\n- 增加细节。\n### 建议复习表达\n- I went there last year."

    monkeypatch.setattr(speaking, "stream_chat", fake_summary)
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


def _wav_bytes(seconds: int = 1) -> bytes:
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(16000)
        output.writeframes(b"\0\0" * 16000 * seconds)
    return buffer.getvalue()


def test_transcription_is_temporary_and_returns_only_text(client, monkeypatch):
    async def fake_transcribe(data: bytes, content_type: str) -> str:
        assert len(data) > 44
        assert content_type == "audio/wav"
        return "I went to the park."

    monkeypatch.setattr(speaking, "transcribe_audio", fake_transcribe)
    response = client.post(
        "/api/speaking/transcribe", content=_wav_bytes(), headers={"Content-Type": "audio/wav"}
    )
    assert response.status_code == 200
    assert response.json() == {"text": "I went to the park."}


def test_transcription_rejects_unsupported_and_overlong_audio(client, monkeypatch):
    unsupported = client.post(
        "/api/speaking/transcribe", content=b"x", headers={"Content-Type": "audio/webm"}
    )
    assert unsupported.status_code == 415
    too_long = client.post(
        "/api/speaking/transcribe",
        content=_wav_bytes(121),
        headers={"Content-Type": "audio/wav"},
    )
    assert too_long.status_code == 413
    assert "120 秒" in too_long.json()["detail"]

    overlong_ogg = client.post(
        "/api/speaking/transcribe",
        content=b"OggS" + b"\0" * 40,
        headers={"Content-Type": "audio/ogg"},
    )
    assert overlong_ogg.status_code == 415


def test_tts_returns_audio_without_persisting_or_logging_text(client, monkeypatch):
    spoken: list[str] = []

    async def fake_tts(text: str) -> tuple[bytes, str]:
        spoken.append(text)
        return b"RIFF-test-audio", "audio/wav"

    monkeypatch.setattr(speaking, "request_tts", fake_tts)
    response = client.post(
        "/api/speaking/tts",
        json={"text": "### 对话回应\nHello there.\n### 表达建议\n- 很自然。"},
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/wav"
    assert response.headers["cache-control"] == "no-store"
    assert response.content == b"RIFF-test-audio"
    natural_reply = client.post("/api/speaking/tts", json={"text": "今天很适合出门散步。"})
    assert natural_reply.status_code == 200
    assert spoken == ["Hello there.", "今天很适合出门散步。"]
    rejected = client.post("/api/speaking/tts", json={"text": "   "})
    assert rejected.status_code == 422


def test_failed_stream_retry_does_not_duplicate_learner_turn(client, monkeypatch):
    session = client.post(
        "/api/speaking/sessions", json={"scenario_code": "daily", "difficulty": "beginner"}
    ).json()

    async def broken_stream(_messages: list[dict[str, str]], max_tokens=None) -> AsyncIterator[str]:
        raise speaking.SpeakingAIError("AI 对话连接中断，请重试；已输入内容会保留")
        yield ""  # pragma: no cover

    monkeypatch.setattr(speaking, "configured", lambda: True)
    monkeypatch.setattr(speaking, "stream_chat", broken_stream)
    first = client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns", json={"content": "Hello there"}
    )
    assert '"type": "error"' in first.text

    async def recovered_stream(_messages: list[dict[str, str]], max_tokens=None) -> AsyncIterator[str]:
        yield "你好。"

    monkeypatch.setattr(speaking, "stream_chat", recovered_stream)
    retry = client.post(
        f"/api/speaking/sessions/{session['session_no']}/turns", json={"content": "Hello there"}
    )
    assert '"type": "complete"' in retry.text
    detail = client.get(f"/api/speaking/sessions/{session['session_no']}").json()
    assert [turn["speaker"] for turn in detail["turns"]] == ["learner", "assistant"]
