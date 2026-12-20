import pytest
from pydantic import ValidationError

from app.schemas import SpeakingScoreOut


def test_formative_speaking_score_accepts_only_bounded_rubric_scores():
    payload = {
        "task_completion": {"score": 4, "evidence": "回答切题。"},
        "vocabulary": {"score": 3, "evidence": "词汇准确。"},
        "grammar": {"score": 4, "evidence": "语法基本准确。"},
        "coherence": {"score": 4, "evidence": "表达有条理。"},
        "strengths": ["有具体例子。"],
        "improvements": ["增加连接词。"],
        "sample_notice": "只评文字内容。",
    }
    assert SpeakingScoreOut.model_validate(payload).grammar.score == 4

    invalid = {**payload, "grammar": {"score": 6, "evidence": "越界分数。"}}
    with pytest.raises(ValidationError):
        SpeakingScoreOut.model_validate(invalid)

    extra = {**payload, "official_band": 7.5}
    with pytest.raises(ValidationError):
        SpeakingScoreOut.model_validate(extra)
