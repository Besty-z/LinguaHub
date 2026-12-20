import asyncio
import json

import httpx
import pytest

from app.config import settings
from app.diagnostics.speaking_ai import configuration_status
from app.services import speaking_ai
from app.services.speaking_ai import english_reply, safe_provider_error

ORIGINAL_ASYNC_CLIENT = httpx.AsyncClient


@pytest.mark.parametrize(
    ("status", "expected"),
    [
        (401, "DeepSeek 凭据无效"),
        (403, "没有此能力的使用权限"),
        (404, "模型或接口不可用"),
        (429, "请求过于频繁"),
        (500, "AI 服务暂时不可用"),
    ],
)
def test_provider_errors_are_classified_without_raw_body(status: int, expected: str):
    message = safe_provider_error(status)
    assert expected in message
    assert "Authorization" not in message


def test_operator_configuration_status_never_includes_api_key(monkeypatch):
    monkeypatch.setattr(settings, "llm_api_key", "CREDENTIAL_SENTINEL")
    monkeypatch.setattr(settings, "llm_model", "deepseek-flash")
    result = configuration_status()
    assert result == {"configured": True, "model_alias": "deepseek-flash"}
    assert all("key" not in str(value).lower() and "secret" not in str(value).lower() for value in result.values())


def test_timeout_has_stable_chinese_message():
    assert safe_provider_error(timeout=True) == "AI 服务响应超时，请稍后重试"


def test_english_reply_extracts_only_spoken_section_and_strips_fence():
    content = "```markdown\n### 对话回应\nThat sounds lovely.\n### 表达建议\n- 可说得更自然。\n```"
    assert english_reply(content) == "That sounds lovely."


def test_english_reply_rejects_unstructured_output():
    assert english_reply("Hello there!") == ""


def _ogg_opus_page(duration_ms: int) -> bytes:
    payload = b"OpusHead" + b"\x00" * 11
    header = bytearray(27)
    header[:4] = b"OggS"
    header[4] = 0
    header[6:14] = int(duration_ms * 48).to_bytes(8, "little")
    header[26] = 1
    return bytes(header) + bytes([len(payload)]) + payload


def test_ogg_duration_is_checked_before_provider_request(monkeypatch):
    _mock_http(monkeypatch, lambda _request: pytest.fail("overlong Ogg must not be sent"))
    with pytest.raises(speaking_ai.SpeakingAIError, match="120 秒"):
        asyncio.run(speaking_ai.transcribe_audio(_ogg_opus_page(121_000), "audio/ogg"))


def _mock_http(monkeypatch, handler):
    transport = httpx.MockTransport(handler)

    def client(*args, **kwargs):
        kwargs["transport"] = transport
        return ORIGINAL_ASYNC_CLIENT(*args, **kwargs)

    monkeypatch.setattr(speaking_ai.httpx, "AsyncClient", client)
    monkeypatch.setattr(settings, "llm_api_key", "CREDENTIAL_SENTINEL")
    monkeypatch.setattr(settings, "llm_model", "deepseek-flash")
    monkeypatch.setattr(settings, "llm_base_url", "https://api.deepseek.com/v1")


def test_chat_service_uses_deepseek_sse_and_parses_delta(monkeypatch):
    def handler(request: httpx.Request):
        assert str(request.url) == "https://api.deepseek.com/v1/chat/completions"
        assert json.loads(request.content)["model"] == "deepseek-flash"
        assert request.headers["authorization"] == "Bearer CREDENTIAL_SENTINEL"
        return httpx.Response(200, text='data: {"choices":[{"delta":{"content":"hello"}}]}\n\ndata: [DONE]\n')

    _mock_http(monkeypatch, handler)

    async def collect():
        return "".join([part async for part in speaking_ai.stream_chat([{"role": "user", "content": "hi"}])])

    assert asyncio.run(collect()) == "hello"


def test_asr_service_uses_multipart_and_extracts_transcript(monkeypatch):
    def handler(request: httpx.Request):
        assert request.url.path == "/v1/tools/asr"
        assert "multipart/form-data" in request.headers["content-type"]
        assert b'name="file"' in request.content
        return httpx.Response(200, json={"text": "Hello there.", "duration_ms": 900})

    _mock_http(monkeypatch, handler)
    result = asyncio.run(speaking_ai.transcribe_audio(b"RIFF" + b"x" * 100, "audio/wav"))
    assert result == "Hello there."


def test_tts_service_returns_audio_and_provider_body_is_never_exposed(monkeypatch):
    def success(request: httpx.Request):
        assert request.url.path == "/v1/tools/tts"
        assert json.loads(request.content)["voice_id"] == "stella"
        return httpx.Response(200, content=b"RIFF-synthetic", headers={"content-type": "audio/wav"})

    _mock_http(monkeypatch, success)
    audio, media_type = asyncio.run(speaking_ai.request_tts("Hello."))
    assert audio == b"RIFF-synthetic"
    assert media_type == "audio/wav"

    def unauthorized(_request: httpx.Request):
        return httpx.Response(401, json={"error": "CREDENTIAL_SENTINEL"})

    _mock_http(monkeypatch, unauthorized)
    with pytest.raises(speaking_ai.SpeakingAIError) as error:
        asyncio.run(speaking_ai.request_tts("Hello."))
    assert "凭据无效" in str(error.value)
    assert "CREDENTIAL_SENTINEL" not in str(error.value)
