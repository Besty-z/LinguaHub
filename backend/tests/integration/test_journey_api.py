from datetime import datetime, timedelta, timezone

from sqlalchemy import select
import pytest

from app.models import JourneyRun
from app.routers import journey
from app.services.journey import expected, tasks


def start(client, scene="JSC-2026-0005", headers=None):
    response = client.post("/api/journey/runs", json={"scene_no": scene}, headers=headers)
    assert response.status_code == 201
    return response.json()


def finish(client, db, run, wrong_at=()):
    row = db.scalar(select(JourneyRun).where(JourneyRun.run_no == run["run_no"]))
    sequence = tasks(row.snapshot, row.mode)
    for index, (phase, item) in enumerate(sequence):
        response = client.post(f"/api/journey/runs/{run['run_no']}/answers", json={
            "index": index, "answer": "暂时想不起来" if index in wrong_at else expected(phase, item),
        })
        assert response.status_code == 200, response.text
    return response.json()["run"]


def test_catalog_filter_preview_no_answer_leak_and_snapshot(client, db_session):
    catalog = client.get("/api/journey/scenes").json()
    assert len(catalog) == 6
    assert "words" not in str(catalog)
    assert len(client.get("/api/journey/scenes?audience=campus&level=stretch").json()) == 1
    assert client.get("/api/journey/scenes?audience=invalid").status_code == 422
    assert client.post("/api/journey/runs", json={"scene_no": "missing"}).status_code == 404
    run = start(client)
    assert run["run_no"].startswith("JRN-") and run["total"] == 12
    assert len(run["preview"]) == 3 and "transfer_answer" not in str(run)
    assert "accepted" not in str(run)
    assert client.post("/api/journey/runs", json={"scene_no": "JSC-2026-0005", "learner_id": 2}).status_code == 422
    assert client.post(f"/api/journey/runs/{run['run_no']}/answers", json={"index": 0, "answer": "咖啡", "correct": True}).status_code == 422
    row = db_session.scalar(select(JourneyRun).where(JourneyRun.run_no == run["run_no"]))
    assert row.snapshot["version"] == "journey-v1"


def test_state_replay_conflict_resume_and_completion(client, db_session):
    run = start(client)
    url = f"/api/journey/runs/{run['run_no']}"
    assert client.post(url + "/answers", json={"index": 1, "answer": "咖啡"}).status_code == 409
    body = {"index": 0, "answer": "暂时想不起来"}
    first = client.post(url + "/answers", json=body).json()
    assert not first["correct"] and first["expected"] == "咖啡"
    assert first["run"]["preview"] == []
    assert client.post(url + "/answers", json=body).json()["run"]["answered"] == 1
    assert client.post(url + "/answers", json={**body, "answer": "咖啡"}).status_code == 409
    assert client.get(url).json()["answered"] == 1
    row = db_session.scalar(select(JourneyRun).where(JourneyRun.run_no == run["run_no"]))
    for index, (phase, item) in enumerate(tasks(row.snapshot, row.mode)[1:], 1):
        response = client.post(url + "/answers", json={"index": index, "answer": expected(phase, item)})
        assert response.status_code == 200
    result = response.json()["run"]
    assert result["completed"] and result["correct"] == 11 and len(result["corrections"]) == 1
    assert result["review_opens_at"] and result["review_closes_at"]
    assert client.post(url + "/answers", json={"index": 12, "answer": "bad"}).status_code == 409
    assert client.post(url + "/answers", json={"index": 0, "answer": "x" * 301}).status_code == 422
    assert client.post(url + "/review").status_code == 409


def test_review_unique_windows_metrics_and_partial_expiry(client, db_session, monkeypatch):
    at = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
    monkeypatch.setattr(journey, "utcnow", lambda: at)
    learning = start(client)
    finish(client, db_session, learning)
    waiting = client.get("/api/journey/dashboard").json()
    assert waiting["recall"]["eligible"] == 0 and waiting["recall"]["accuracy"] is None
    monkeypatch.setattr(journey, "utcnow", lambda: at + timedelta(hours=24))
    url = f"/api/journey/runs/{learning['run_no']}/review"
    review = client.post(url).json()
    assert review["preview"] == [] and review["total"] == 6
    assert client.post(url).json()["run_no"] == review["run_no"]
    finish(client, db_session, review, wrong_at=(0, 3))
    metrics = client.get("/api/journey/dashboard").json()
    for key in ("recall", "transfer"):
        assert metrics[key] == dict(answered=3, correct=2, eligible=3, accuracy=66.7, participation=100.0, overall=66.7)
    assert metrics["recent"][0]["state"] == "reviewed"
    monkeypatch.setattr(journey, "utcnow", lambda: at)
    missed = start(client)
    finish(client, db_session, missed)
    monkeypatch.setattr(journey, "utcnow", lambda: at + timedelta(hours=48))
    partial = client.post(f"/api/journey/runs/{missed['run_no']}/review").json()
    assert partial["mode"] == "review"
    answer_url = f"/api/journey/runs/{partial['run_no']}/answers"
    assert client.post(answer_url, json={"index": 0, "answer": "coffee"}).status_code == 200
    monkeypatch.setattr(journey, "utcnow", lambda: at + timedelta(hours=48, microseconds=1))
    assert client.post(answer_url, json={"index": 1, "answer": "small"}).status_code == 409
    assert client.post(f"/api/journey/runs/{missed['run_no']}/review").status_code == 409
    metrics = client.get("/api/journey/dashboard").json()
    assert metrics["recall"]["eligible"] == 6 and metrics["recall"]["answered"] == 4
    assert metrics["transfer"]["answered"] == 3 and metrics["transfer"]["participation"] == 50
    assert any(item["state"] == "expired" for item in metrics["recent"])


def test_ownership_all_mutations_and_invalid_token(client, db_session):
    run = start(client)
    account = client.post("/api/auth/register", json={"email": "journey-other@example.com", "password": "password-123", "display_name": "旅者"}).json()
    headers = {"Authorization": "Bearer " + account["access_token"]}
    url = f"/api/journey/runs/{run['run_no']}"
    assert client.get(url, headers=headers).status_code == 404
    assert client.post(url + "/answers", json={"index": 0, "answer": "咖啡"}, headers=headers).status_code == 404
    assert client.post(url + "/review", headers=headers).status_code == 404
    assert client.get("/api/journey/dashboard", headers=headers).json()["recent"] == []
    assert client.get(url, headers={"Authorization": "Bearer invalid"}).status_code == 401
    other = start(client, headers=headers)
    assert client.get(f"/api/journey/runs/{other['run_no']}").status_code == 404


def test_unfinished_or_review_cannot_spawn_review(client, db_session, monkeypatch):
    run = start(client)
    assert client.post(f"/api/journey/runs/{run['run_no']}/review").status_code == 409
    finish(client, db_session, run)
    row = db_session.scalar(select(JourneyRun).where(JourneyRun.run_no == run["run_no"]))
    monkeypatch.setattr(journey, "utcnow", lambda: row.completed_at + timedelta(hours=25))
    review = client.post(f"/api/journey/runs/{run['run_no']}/review").json()
    assert client.post(f"/api/journey/runs/{review['run_no']}/review").status_code == 409


@pytest.mark.parametrize("scene_no", [f"JSC-2026-{i:04d}" for i in range(1, 7)])
def test_all_six_scenes_finish_via_real_api(client, db_session, scene_no):
    result = finish(client, db_session, start(client, scene=scene_no))
    assert result["completed"] and result["correct"] == 12 and not result["corrections"]
