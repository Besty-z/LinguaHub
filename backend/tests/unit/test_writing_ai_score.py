from decimal import Decimal

import pytest

from app.services.writing_ai import calculate_total, parse_score, result_payload


VALID = """{
  "content":{"score":4,"evidence":"回应了题目并给出例子。","suggestion":"再补充一个具体细节。"},
  "vocabulary":{"score":3,"evidence":"用词基本准确。","suggestion":"尝试替换重复词语。"},
  "grammar":{"score":4,"evidence":"句子结构基本准确。","suggestion":"检查个别时态。"},
  "structure":{"score":5,"evidence":"观点按顺序展开。","suggestion":"保持段落衔接。"},
  "strengths":["有清晰观点。"],"improvements":["补充细节。"]
}"""


def test_writing_score_uses_question_scale_and_half_up_rounding():
    assert calculate_total(Decimal("10"), [4, 3, 4, 5]) == Decimal("8.0")
    assert calculate_total(Decimal("7.5"), [1, 1, 1, 1]) == Decimal("1.5")
    assert calculate_total(Decimal("10"), [5, 5, 5, 5]) == Decimal("10.0")
    assert calculate_total(Decimal("10"), [0, 0, 0, 0]) == Decimal("0.0")


@pytest.mark.parametrize("scores", [[-1, 1, 1, 1], [6, 1, 1, 1], [True, 1, 1, 1], [1, 1, 1]])
def test_writing_score_rejects_invalid_dimension_values(scores):
    with pytest.raises(ValueError):
        calculate_total(Decimal("10"), scores)


def test_writing_score_parses_json_and_strips_fence():
    parsed = parse_score(VALID)
    assert parsed.content.score == 4
    assert parse_score(f"```json\n{VALID}\n```").structure.score == 5
    assert result_payload(parsed, Decimal("10"))["total_score"] == 8.0


@pytest.mark.parametrize("raw", ["{}", VALID.replace('"score":4', '"score":6', 1), VALID.replace('"suggestion":"保持段落衔接。"', '"unexpected":true')])
def test_writing_score_rejects_invalid_model_contract(raw):
    with pytest.raises(ValueError, match="评分结果格式异常"):
        parse_score(raw)


def test_writing_score_rejects_invalid_max_score():
    with pytest.raises(ValueError, match="题目评分量尺无效"):
        calculate_total(Decimal("0"), [1, 2, 3, 4])
