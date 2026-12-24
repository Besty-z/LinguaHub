from collections import defaultdict
from datetime import date, timedelta


def _group_by_date(items):
    grouped = defaultdict(list)
    for item in items:
        grouped[item["scheduledDate"]].append(item)
    return grouped


def test_plan_crud_and_activity_flow(client):
    created = client.post(
        "/api/plans",
        json={
            "exam": "IELTS",
            "startLevel": "5.5",
            "targetScore": 6.5,
            "weeks": 8,
            "dailyMinutes": 60,
        },
    )
    assert created.status_code == 201
    plan = created.json()
    assert plan["planNo"].startswith("PLN-")
    assert plan["status"] == "Active"
    assert plan["weeks"] == 8
    assert plan["dailyMinutes"] == 60

    generated = client.get(f"/api/plans/{plan['planNo']}/activities")
    assert generated.status_code == 200
    items = generated.json()
    assert items
    first = items[0]
    assert first["title"].startswith("第1周：")
    # 每项都要能直接开始：内容、耗时、完成条件、推荐原因、落地链接齐全
    assert first["focus"] and first["detail"] and first["completion"] and first["reason"]
    assert first["minutes"] >= 10
    assert first["actionLabel"] in ("开始学习", "继续学习")
    assert first["href"].startswith("/practice/")
    assert first["week"] == 1
    assert first["scheduledDate"]
    assert first["status"] == "pending"
    # 每天按可用十分钟数排 1~4 项，且当天总时长不超过计划设定
    by_date = _group_by_date(items)
    assert len(by_date) == 40  # 每周 5 个学习日 × 8 周
    for day_items in by_date.values():
        assert 1 <= len(day_items) <= 4
        assert sum(item["minutes"] for item in day_items) <= 60

    listed = client.get("/api/plans")
    assert listed.status_code == 200
    assert plan["planNo"] in {item["planNo"] for item in listed.json()}

    updated = client.patch(
        f"/api/plans/{plan['planNo']}", json={"weeks": 12, "dailyMinutes": 90}
    )
    assert updated.status_code == 200
    assert updated.json()["weeks"] == 12
    assert updated.json()["dailyMinutes"] == 90
    regenerated = client.get(f"/api/plans/{plan['planNo']}/activities").json()
    regenerated_by_date = _group_by_date(regenerated)
    assert len(regenerated_by_date) == 60  # 每周 5 个学习日 × 12 周
    for day_items in regenerated_by_date.values():
        assert 1 <= len(day_items) <= 4
        assert sum(item["minutes"] for item in day_items) <= 90

    rebuilt = client.post(f"/api/plans/{plan['planNo']}/generate")
    assert rebuilt.status_code == 200
    assert len(rebuilt.json()) == len(regenerated)

    activity = client.post(
        f"/api/plans/{plan['planNo']}/activities",
        json={
            "title": "完成一组听力练习",
            "skill": "LISTENING",
            "scheduledDate": date.today().isoformat(),
            "sortOrder": 1,
        },
    )
    assert activity.status_code == 201
    assert activity.json()["skill"] == "LISTENING"
    assert activity.json()["done"] is False

    completed = client.patch(
        f"/api/plans/{plan['planNo']}/activities/{activity.json()['id']}",
        json={"status": "completed"},
    )
    assert completed.status_code == 200
    assert completed.json()["done"] is True

    overview = client.get("/api/overview")
    assert overview.status_code == 200
    assert overview.json()["currentPlan"]["planNo"] == plan["planNo"]
    assert activity.json()["id"] in {item["id"] for item in overview.json()["todayTasks"]}
    assert overview.json()["nextTask"]["id"] in {
        item["id"] for item in overview.json()["todayTasks"]
    }

    paused = client.patch(f"/api/plans/{plan['planNo']}", json={"status": "Paused"})
    assert paused.status_code == 200
    assert paused.json()["status"] == "Paused"
    invalid_transition = client.patch(
        f"/api/plans/{plan['planNo']}", json={"status": "Completed"}
    )
    assert invalid_transition.status_code == 409


def test_updating_plan_keeps_completed_results(client):
    created = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "四级 450 分左右",
            "targetScore": 500,
            "weeks": 2,
            "dailyMinutes": 45,
        },
    )
    assert created.status_code == 201
    plan_no = created.json()["planNo"]
    before = client.get(f"/api/plans/{plan_no}/activities").json()
    done = before[0]
    completed = client.patch(
        f"/api/plans/{plan_no}/activities/{done['id']}",
        json={"status": "completed"},
    )
    assert completed.status_code == 200

    updated = client.patch(
        f"/api/plans/{plan_no}", json={"weeks": 4, "dailyMinutes": 60}
    )
    assert updated.status_code == 200

    after = client.get(f"/api/plans/{plan_no}/activities").json()
    # 已完成的任务不会被清空，也不会被重复生成
    assert done["id"] in {item["id"] for item in after}
    kept = [item for item in after if item["id"] == done["id"]]
    assert len(kept) == 1
    assert kept[0]["done"] is True
    # 计划变长后任务变多
    assert len(after) > len(before)


def test_overdue_tasks_can_be_postponed_or_skipped(client, db_session):
    from app.models import LearningPlan, PlanActivity

    created = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "四级基础",
            "targetScore": 500,
            "weeks": 1,
            "dailyMinutes": 45,
        },
    )
    assert created.status_code == 201
    plan_no = created.json()["planNo"]

    plan = db_session.query(LearningPlan).filter(LearningPlan.plan_no == plan_no).one()
    rows = (
        db_session.query(PlanActivity)
        .filter(PlanActivity.plan_id == plan.id)
        .order_by(PlanActivity.sort_order)
        .limit(2)
        .all()
    )
    yesterday = date.today() - timedelta(days=1)
    for row in rows:
        row.scheduled_date = yesterday
    db_session.flush()

    overview = client.get("/api/overview").json()
    overdue_ids = {item["id"] for item in overview["overdueTasks"]}
    assert {row.activity_no for row in rows} <= overdue_ids

    skipped = client.patch(
        f"/api/plans/{plan_no}/activities/{rows[0].activity_no}",
        json={"status": "skipped", "reason": "时间不够"},
    )
    assert skipped.status_code == 200
    assert skipped.json()["status"] == "skipped"
    assert skipped.json()["skipReason"] == "时间不够"

    postponed = client.patch(
        f"/api/plans/{plan_no}/activities/{rows[1].activity_no}",
        json={"scheduledDate": date.today().isoformat()},
    )
    assert postponed.status_code == 200
    assert postponed.json()["scheduledDate"] == date.today().isoformat()
    assert postponed.json()["status"] in ("pending", "in_progress")

    overview_after = client.get("/api/overview").json()
    overdue_after = {item["id"] for item in overview_after["overdueTasks"]}
    assert rows[0].activity_no not in overdue_after
    assert rows[1].activity_no not in overdue_after
    assert rows[1].activity_no in {item["id"] for item in overview_after["todayTasks"]}


def test_delete_plan_removes_activities(client, db_session):
    from app.models import LearningPlan, PlanActivity

    created = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "四级基础",
            "targetScore": 500,
            "weeks": 1,
            "dailyMinutes": 45,
        },
    )
    assert created.status_code == 201
    plan_no = created.json()["planNo"]

    plan = db_session.query(LearningPlan).filter(LearningPlan.plan_no == plan_no).one()
    plan_id = plan.id
    assert (
        db_session.query(PlanActivity).filter(PlanActivity.plan_id == plan_id).count() > 0
    )

    removed = client.delete(f"/api/plans/{plan_no}")
    assert removed.status_code == 204

    assert client.get(f"/api/plans/{plan_no}").status_code == 404
    assert client.get(f"/api/plans/{plan_no}/activities").status_code == 404
    assert plan_no not in {item["planNo"] for item in client.get("/api/plans").json()}
    db_session.expire_all()
    assert (
        db_session.query(PlanActivity).filter(PlanActivity.plan_id == plan_id).count() == 0
    )
    assert client.delete(f"/api/plans/{plan_no}").status_code == 404


def test_plan_score_validation_returns_chinese_error(client):
    response = client.post(
        "/api/plans",
        json={
            "exam": "IELTS",
            "startLevel": "5.5",
            "targetScore": 6.25,
            "weeks": 8,
            "dailyMinutes": 60,
        },
    )
    assert response.status_code == 422
    assert "雅思目标分数按 0.5 分递增" in response.text


def test_plan_rejects_blank_start_level(client):
    response = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "   ",
            "targetScore": 500,
            "weeks": 8,
            "dailyMinutes": 60,
        },
    )
    assert response.status_code == 422
    assert "请填写英语起点" in response.text


def test_plan_activity_must_belong_to_plan_period(client):
    created = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "四级基础",
            "targetScore": 500,
            "weeks": 1,
            "dailyMinutes": 60,
        },
    )
    assert created.status_code == 201
    response = client.post(
        f"/api/plans/{created.json()['planNo']}/activities",
        json={
            "title": "超出周期的活动",
            "skill": "READING",
            "scheduledDate": "2099-01-01",
        },
    )
    assert response.status_code == 422
    assert response.json()["detail"] == "活动日期必须位于学习计划周期内"


def test_plan_activity_can_be_customized_and_deleted(client):
    created = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "四级基础",
            "targetScore": 500,
            "weeks": 1,
            "dailyMinutes": 60,
        },
    )
    assert created.status_code == 201
    plan_no = created.json()["planNo"]
    today = date.today().isoformat()

    added = client.post(
        f"/api/plans/{plan_no}/activities",
        json={
            "title": "背 30 个六级高频词",
            "skill": "VOCABULARY",
            "scheduledDate": today,
        },
    )
    assert added.status_code == 201
    activity_no = added.json()["id"]
    assert added.json()["title"] == "背 30 个六级高频词"

    edited = client.patch(
        f"/api/plans/{plan_no}/activities/{activity_no}",
        json={"title": "背 20 个六级高频词", "skill": "READING"},
    )
    assert edited.status_code == 200
    assert edited.json()["title"] == "背 20 个六级高频词"
    assert edited.json()["skill"] == "READING"

    blank_title = client.patch(
        f"/api/plans/{plan_no}/activities/{activity_no}", json={"title": "   "}
    )
    assert blank_title.status_code == 422
    out_of_range = client.patch(
        f"/api/plans/{plan_no}/activities/{activity_no}",
        json={"scheduledDate": "2099-01-01"},
    )
    assert out_of_range.status_code == 422

    # 系统生成的安排也能单独删除，其余任务不受影响
    generated = client.get(f"/api/plans/{plan_no}/activities").json()
    target = next(item for item in generated if item["id"] != activity_no)
    assert client.delete(f"/api/plans/{plan_no}/activities/{target['id']}").status_code == 204
    remaining = {item["id"] for item in client.get(f"/api/plans/{plan_no}/activities").json()}
    assert target["id"] not in remaining
    assert activity_no in remaining

    assert client.delete(f"/api/plans/{plan_no}/activities/{activity_no}").status_code == 204
    assert client.delete(f"/api/plans/{plan_no}/activities/{activity_no}").status_code == 404


def test_plan_activity_points_to_concrete_question_then_continue(client):
    created = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "四级 450 分左右",
            "targetScore": 500,
            "weeks": 1,
            "dailyMinutes": 60,
        },
    )
    assert created.status_code == 201
    plan_no = created.json()["planNo"]
    activities = client.get(f"/api/plans/{plan_no}/activities").json()
    reading = next(item for item in activities if item["skill"] == "READING")
    assert reading["href"].startswith("/practice/reading?question=QST-")
    assert "track=CET6" in reading["href"]
    assert reading["questionNo"]
    assert reading["actionLabel"] in ("开始学习", "继续学习")

    # 把该专项新题逐道做完后，任务应转为“继续学习”
    for _ in range(10):
        activities = client.get(f"/api/plans/{plan_no}/activities").json()
        reading = next(item for item in activities if item["skill"] == "READING")
        if reading["actionLabel"] == "继续学习":
            break
        client.post(
            f"/api/practice/questions/{reading['questionNo']}/attempts",
            json={"answer": "A"},
        )
    assert reading["actionLabel"] == "继续学习"


def test_practice_submission_auto_completes_task(client, db_session):
    from app.models import ExerciseQuestion

    created = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "四级 450 分左右",
            "targetScore": 500,
            "weeks": 1,
            "dailyMinutes": 45,
        },
    )
    assert created.status_code == 201
    plan_no = created.json()["planNo"]
    today = date.today().isoformat()
    activities = client.get(f"/api/plans/{plan_no}/activities").json()
    listening = next(
        item
        for item in activities
        if item["skill"] == "LISTENING" and item["scheduledDate"] == today
    )
    answer = (
        db_session.query(ExerciseQuestion)
        .filter(ExerciseQuestion.question_no == listening["questionNo"])
        .one()
        .answer_key
    )
    submitted = client.post(
        f"/api/practice/questions/{listening['questionNo']}/attempts",
        json={"answer": answer},
    )
    assert submitted.json()["is_correct"] is True

    after = client.get(f"/api/plans/{plan_no}/activities").json()
    task = next(item for item in after if item["id"] == listening["id"])
    assert task["done"] is True
    assert task["completionSource"] == "practice"
    assert task["achieved"] is True

    # 主观题/答错：保留完成记录但不算达标，并给出复习提示
    speaking = next(
        item
        for item in after
        if item["skill"] == "SPEAKING" and item["scheduledDate"] == today
    )
    client.post(
        f"/api/practice/questions/{speaking['questionNo']}/attempts",
        json={"answer": "This is my spoken answer."},
    )
    overview = client.get("/api/overview").json()
    task = next(item for item in overview["todayTasks"] if item["id"] == speaking["id"])
    assert task["done"] is True
    assert task["completionSource"] == "practice"
    assert task["achieved"] is False
    assert overview["reviewHint"]


def test_trim_today_keeps_most_important_and_postpones(client):
    created = client.post(
        "/api/plans",
        json={
            "exam": "CET6",
            "startLevel": "四级基础",
            "targetScore": 500,
            "weeks": 2,
            "dailyMinutes": 45,
        },
    )
    assert created.status_code == 201
    plan_no = created.json()["planNo"]
    today = date.today().isoformat()
    before = [
        item
        for item in client.get(f"/api/plans/{plan_no}/activities").json()
        if item["scheduledDate"] == today
    ]
    assert len(before) >= 2

    response = client.post(
        f"/api/plans/{plan_no}/trim-today", json={"minutes": 10}
    )
    assert response.status_code == 200
    summary = response.json()
    assert summary["kept"] == 1
    assert summary["postponed"] == len(before) - 1

    after = [
        item
        for item in client.get(f"/api/plans/{plan_no}/activities").json()
        if item["scheduledDate"] == today
    ]
    assert len(after) == 1
