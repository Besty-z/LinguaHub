import pytest
from pydantic import ValidationError

from app.schemas import PlanCreateIn


def test_ielts_plan_accepts_half_band_score():
    plan = PlanCreateIn(
        exam="IELTS",
        startLevel="5.5",
        targetScore=6.5,
        weeks=8,
        dailyMinutes=60,
    )
    assert plan.targetScore == 6.5


@pytest.mark.parametrize(
    ("exam", "score"),
    [("IELTS", 6.25), ("IELTS", 9.5), ("CET4", 711), ("CET6", 500.5)],
)
def test_plan_rejects_scores_outside_exam_scale(exam, score):
    with pytest.raises(ValidationError):
        PlanCreateIn(
            exam=exam,
            startLevel="起点",
            targetScore=score,
            weeks=8,
            dailyMinutes=60,
        )


@pytest.mark.parametrize("field_value", [(0, 60), (53, 60), (8, 14), (8, 601)])
def test_plan_rejects_duration_and_daily_minutes_outside_bounds(field_value):
    weeks, daily_minutes = field_value
    with pytest.raises(ValidationError):
        PlanCreateIn(
            exam="CET6",
            startLevel="四级基础",
            targetScore=500,
            weeks=weeks,
            dailyMinutes=daily_minutes,
        )
