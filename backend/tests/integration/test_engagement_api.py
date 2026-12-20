from datetime import date, timedelta

from app.models import Learner, LearnerStudyDay
from app.services.numbering import next_learner_no


def test_check_in_is_idempotent_and_reports_streak(client):
    initial = client.get("/api/engagement")
    assert initial.status_code == 200
    assert initial.json()["current_streak"] == 0
    assert initial.json()["total_days"] == 0

    first = client.post("/api/engagement/check-in", json={"minutes": 30})
    assert first.status_code == 200
    assert first.json()["checked_in_today"] is True
    assert first.json()["current_streak"] == 1
    assert first.json()["total_days"] == 1

    repeated = client.post("/api/engagement/check-in", json={"minutes": 60})
    assert repeated.status_code == 200
    assert repeated.json()["total_days"] == 1
    assert repeated.json()["total_minutes"] == 60


def test_plan_activity_completion_creates_study_day(client):
    created = client.post(
        "/api/plans",
        json={"exam": "CET6", "startLevel": "四级基础", "targetScore": 500, "weeks": 1, "dailyMinutes": 45},
    )
    activity = client.get(f"/api/plans/{created.json()['planNo']}/activities").json()[0]
    completed = client.patch(
        f"/api/plans/{created.json()['planNo']}/activities/{activity['id']}",
        json={"status": "completed"},
    )
    assert completed.status_code == 200
    summary = client.get("/api/engagement").json()
    assert summary["checked_in_today"] is True
    assert summary["total_minutes"] >= 45


def test_leaderboard_orders_by_streak_and_keeps_personal_rank(client, db_session):
    first = client.post("/api/engagement/check-in", json={"minutes": 30})
    assert first.status_code == 200
    demo = db_session.query(Learner).filter(Learner.learner_no == "LRN-2026-0001").one()
    other = Learner(learner_no=next_learner_no(db_session), display_name="连续学习者")
    db_session.add(other)
    db_session.flush()
    for offset in (0, 1, 2):
        db_session.add(
            LearnerStudyDay(
                study_day_no=f"TEST-STD-{offset}",
                learner_id=other.id,
                study_date=date.today() - timedelta(days=offset),
                minutes=30,
                points=10,
                source="test",
            )
        )
    db_session.flush()

    response = client.get("/api/engagement/leaderboard?limit=20")
    assert response.status_code == 200
    body = response.json()
    assert body["entries"][0]["display_name"] == "连续学习者"
    assert body["entries"][0]["current_streak"] == 3
    assert body["my_rank"] == 2
    assert any(entry["learner_no"] == demo.learner_no and entry["is_me"] for entry in body["entries"])
