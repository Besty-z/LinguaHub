import pytest

from app.services.response_modes import mode_prompt, translation_key, valid_mode_response
from app.services.speaking_ai import english_reply


@pytest.mark.parametrize("text", ["改革开放", " opening-up ", "reform and opening up", "银行"])
def test_exact_short_phrase_cache_key(text):
    assert translation_key(text, "concise", True)
    assert translation_key(text, "concise", True) == translation_key(text.strip(), "concise", True)
    assert translation_key(text, "concise", True) != translation_key(text, "concise", False)
    assert translation_key(text, "learning", True) is None


@pytest.mark.parametrize("text", ["", "a@b.com", "12345", "What is that?", "我是谁", "上面的词", "tell me more", "a" * 65])
def test_unsafe_or_contextual_inputs_not_cached(text):
    assert translation_key(text, "concise", True) is None


def test_modes_and_validation():
    assert "only the translated" in mode_prompt("concise", True, "daily", None, "beginner", None)
    assert "English only" in mode_prompt("learning", False, "daily", None, "beginner", None)
    assert valid_mode_response("reform and opening-up", "concise", True)
    assert not valid_mode_response("### 对话回应\nhello", "concise", True)
    assert not valid_mode_response("", "concise", True)
    bilingual = "### 对话回应\nHello.\n### 中文释义\n你好。\n### 表达建议\n- 很自然。"
    assert valid_mode_response(bilingual, "learning", True)
    assert english_reply(bilingual) == "Hello."
    assert not valid_mode_response(bilingual, "learning", False)
    assert not valid_mode_response("### 对话回应\nHello.\n### 表达建议\n- Hello.", "learning", True)


def test_model_and_endpoint_invalidate(monkeypatch):
    from app.config import settings
    original = translation_key("改革开放", "concise", True)
    monkeypatch.setattr(settings, "llm_model", "different-model")
    assert original != translation_key("改革开放", "concise", True)
    second = translation_key("改革开放", "concise", True)
    monkeypatch.setattr(settings, "llm_base_url", "https://different.invalid/v1")
    assert second != translation_key("改革开放", "concise", True)
