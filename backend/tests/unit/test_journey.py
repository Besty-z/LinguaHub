from datetime import datetime, timedelta, timezone

import pytest

from app.services.journey import SCENES, expected, grade, normalize, question, ratio, tasks, window


@pytest.mark.parametrize("scene", SCENES, ids=lambda s: s["scene_no"])
def test_content_complete_and_all_stages_grade(scene):
    assert len(scene["words"]) == 3
    assert len({w["key"] for w in scene["words"]}) == 3
    assert len(tasks(scene, "learn")) == 12
    assert len(tasks(scene, "review")) == 6
    for index, (phase, item) in enumerate(tasks(scene, "learn")):
        assert grade(phase, item, expected(phase, item))
        assert not grade(phase, item, "wrong answer")
        assert not grade(phase, item, "")
        q = question(scene, "learn", index)
        assert q["index"] == index and "expected" not in q and "accepted" not in q
        if phase in {"recall", "transfer"}:
            assert not q.get("word_key") and "tokens" not in q and "options" not in q
        if phase == "build":
            assert sorted(q["tokens"]) == sorted(item["example"].split())
        if phase == "transfer":
            assert item["example"] != item["transfer_answer"]
            for accepted in item["accepted"]:
                assert grade(phase, item, accepted)
    assert question(scene, "learn", 12) is None
    assert question(scene, "review", 6) is None


def test_theme_level_cartesian_product_and_original_ids():
    assert {(s["audience"], s["level"]) for s in SCENES} == {
        (a, level) for a in ("children", "campus", "adult") for level in ("starter", "stretch")
    }
    assert len({s["scene_no"] for s in SCENES}) == 6


@pytest.mark.parametrize(("text", "expected_value"), [
    ("  ＡＰＰＬＥ！  ", "apple"), ("I'd   like a small cup.", "i'd like a small cup"),
    ("I’d like a small cup！", "i'd like a small cup"), ("一些，水", "一些 水"),
    ("", ""), (" \n ", ""),
])
def test_normalize(text, expected_value):
    assert normalize(text) == expected_value


@pytest.mark.parametrize(("hours", "state"), [(0, "waiting"), (23.999, "waiting"), (24, "due"), (48, "due"), (48.001, "expired")])
def test_window_boundaries(hours, state):
    at = datetime(2026, 12, 21, tzinfo=timezone.utc)
    assert window(at, at + timedelta(hours=hours)) == state


def test_zero_denominator_and_rates():
    assert ratio(0, 0) is None
    assert ratio(1, 3) == 33.3
    assert ratio(0, 3) == 0
