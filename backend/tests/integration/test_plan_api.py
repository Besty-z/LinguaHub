from datetime import date, timedelta
from decimal import Decimal

import pytest

from app.models import (
    AssessmentBlueprint,
    Learner,
    LearningPlan,
    SkillScore,
)
from app.models import TestAttempt as DbTestAttempt
from app.models import TestForm as DbTestForm

pytestmark = pytest.mark.anyio


async def test_learner_can_create_and_read_own_plan(client):
    learner_response = await client.post("/api/v1/learners", json={"display_name": "测试学习者"})
    assert learner_response.status_code == 201
    learner_no = learner_response.json()["business_no"]
    headers = {"X-EL-Dev-Learner-No": learner_no}

    start = date.today() + timedelta(days=1)
    plan_response = await client.post(
        f"/api/v1/learners/{learner_no}/plans",
        headers=headers,
        json={
            "exam_track": "CET6",
            "start_level": "四级基础",
            "target_score": 500,
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=60)).isoformat(),
        },
    )
    assert plan_response.status_code == 201
    plan = plan_response.json()
    assert plan["business_no"].startswith("PLN-")
    assert plan["score_scale"] == "CET_710"

    read_response = await client.get(
        f"/api/v1/learners/{learner_no}/plans/{plan['business_no']}", headers=headers
    )
    assert read_response.status_code == 200
    assert read_response.json()["target_score"] == "500.00"


async def test_learner_cannot_read_another_learners_plan(client):
    learner_response = await client.post("/api/v1/learners", json={"display_name": "学习者甲"})
    learner_no = learner_response.json()["business_no"]
    start = date.today() + timedelta(days=1)
    plan_response = await client.post(
        f"/api/v1/learners/{learner_no}/plans",
        headers={"X-EL-Dev-Learner-No": learner_no},
        json={
            "exam_track": "IELTS",
            "start_level": "基础",
            "target_score": 6.5,
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=90)).isoformat(),
        },
    )
    plan_no = plan_response.json()["business_no"]

    response = await client.get(
        f"/api/v1/learners/{learner_no}/plans/{plan_no}",
        headers={"X-EL-Dev-Learner-No": "LRN-OTHER"},
    )
    assert response.status_code == 403


async def test_invalid_exam_score_scale_is_rejected(client):
    learner_response = await client.post("/api/v1/learners", json={"display_name": "学习者乙"})
    learner_no = learner_response.json()["business_no"]
    start = date.today() + timedelta(days=1)

    response = await client.post(
        f"/api/v1/learners/{learner_no}/plans",
        headers={"X-EL-Dev-Learner-No": learner_no},
        json={
            "exam_track": "IELTS",
            "start_level": "基础",
            "target_score": 700,
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=60)).isoformat(),
        },
    )
    assert response.status_code == 422


async def test_assessment_summary_reports_complete_plan_cycle(client, db_session):
    start = date.today()
    learner = Learner(display_name="汇总测试学生")
    db_session.add(learner)
    db_session.flush()
    plan = LearningPlan(
        learner_id=learner.id,
        exam_track="CET4",
        start_level="起点",
        target_score=Decimal(500),
        score_scale="CET_710",
        start_date=start,
        end_date=start + timedelta(days=30),
        status="completed",
    )
    db_session.add(plan)
    db_session.flush()

    for skill in ("listening", "speaking", "reading", "writing", "vocabulary"):
        blueprint = AssessmentBlueprint(
            exam_track="CET4",
            skill_type=skill,
            version="v1",
            question_count=1,
            total_points=10,
            duration_minutes=10,
            rubric_version="rubric-v1",
            status="approved",
        )
        db_session.add(blueprint)
        db_session.flush()
        for phase, variant, score in (("pre", "A", 4), ("post", "B", 6)):
            form = DbTestForm(blueprint_id=blueprint.id, variant=variant, status="approved")
            db_session.add(form)
            db_session.flush()
            attempt = DbTestAttempt(
                learner_id=learner.id,
                plan_id=plan.id,
                form_id=form.id,
                phase=phase,
                status="graded",
                answers={},
                total_score=Decimal(score),
                score_scale="EL_TEST_POINTS",
            )
            db_session.add(attempt)
            db_session.flush()
            db_session.add(
                SkillScore(
                    attempt_id=attempt.id,
                    skill_type=skill,
                    score=Decimal(score),
                    max_score=Decimal(10),
                    score_scale="EL_TEST_POINTS",
                )
            )
    db_session.commit()

    response = await client.get("/api/v1/analytics/assessment-summary")
    assert response.status_code == 200
    group = response.json()["groups"][0]
    assert group["exam_track"] == "CET4"
    assert group["completed_cycles"] == 1
    assert group["improved_cycles"] == 1
    assert group["improvement_rate_percent"] == "100.00"
    assert group["average_total_score_change"] == "10.00"
