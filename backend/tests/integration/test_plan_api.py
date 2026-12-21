from datetime import date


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
    assert len(generated.json()) == 40
    first = generated.json()[0]
    assert first["title"].startswith("第1周：")
    # 每项都要能直接开始：内容、耗时、完成条件、推荐原因、落地链接齐全
    assert first["focus"] and first["detail"] and first["completion"] and first["reason"]
    assert first["minutes"] >= 10
    assert first["actionLabel"] in ("开始学习", "继续学习")
    assert first["href"].startswith("/practice/")
    assert first["week"] == 1
    assert first["scheduledDate"]

    listed = client.get("/api/plans")
    assert listed.status_code == 200
    assert plan["planNo"] in {item["planNo"] for item in listed.json()}

    updated = client.patch(
        f"/api/plans/{plan['planNo']}", json={"weeks": 12, "dailyMinutes": 90}
    )
    assert updated.status_code == 200
    assert updated.json()["weeks"] == 12
    assert updated.json()["dailyMinutes"] == 90
    regenerated = client.get(f"/api/plans/{plan['planNo']}/activities")
    assert len(regenerated.json()) == 60

    rebuilt = client.post(f"/api/plans/{plan['planNo']}/generate")
    assert rebuilt.status_code == 200
    assert len(rebuilt.json()) == 60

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

    # 做完这道题后，同一任务应可“继续学习”
    client.post(
        f"/api/practice/questions/{reading['questionNo']}/attempts", json={"answer": "A"}
    )
    activities = client.get(f"/api/plans/{plan_no}/activities").json()
    reading = next(item for item in activities if item["skill"] == "READING")
    assert reading["actionLabel"] == "继续学习"
