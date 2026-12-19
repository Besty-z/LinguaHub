from datetime import date, timedelta
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.schemas import PlanCreate


def test_ielts_plan_uses_band_scale():
    start = date.today()
    plan = PlanCreate(
        exam_track="IELTS",
        start_level="基础",
        target_score=Decimal("6.5"),
        start_date=start,
        end_date=start + timedelta(days=90),
    )

    assert plan.score_scale == "IELTS_BAND"


def test_cet_plan_uses_710_point_scale():
    start = date.today()
    plan = PlanCreate(
        exam_track="CET6",
        start_level="四级基础",
        target_score=Decimal(500),
        start_date=start,
        end_date=start + timedelta(days=60),
    )

    assert plan.score_scale == "CET_710"


@pytest.mark.parametrize(
    ("exam_track", "target_score"),
    [("IELTS", 10), ("IELTS", 6.25), ("CET4", 711), ("CET6", 500.5)],
)
def test_plan_rejects_score_outside_exam_scale(exam_track, target_score):
    start = date.today()
    with pytest.raises(ValidationError):
        PlanCreate(
            exam_track=exam_track,
            start_level="起点",
            target_score=target_score,
            start_date=start,
            end_date=start + timedelta(days=30),
        )


def test_plan_requires_positive_duration():
    start = date.today()
    with pytest.raises(ValidationError):
        PlanCreate(
            exam_track="CET4",
            start_level="起点",
            target_score=500,
            start_date=start,
            end_date=start,
        )
