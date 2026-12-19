from sqlalchemy import select

from app.models import ExerciseQuestion


def _blueprint(client, track="CET6"):
    data = client.get(
        "/api/assessment-blueprints", params={"exam_track": track}
    ).json()
    assert data
    return data[0]


def _answers(db, client, blueprint_no, phase, correct=True):
    form = client.get(f"/api/assessments/{blueprint_no}/{phase}").json()
    answers = []
    for question in form["questions"]:
        row = db.execute(
            select(ExerciseQuestion).where(
                ExerciseQuestion.question_no == question["question_no"]
            )
        ).scalar_one()
        if row.content_type == "subjective":
            continue
        answers.append(
            {
                "question_no": question["question_no"],
                "answer": row.answer_key if correct else "Z",
            }
        )
    return form, answers


def test_forms_use_disjoint_questions_and_hide_answers(client):
    blueprint = _blueprint(client)
    pre = client.get(f"/api/assessments/{blueprint['blueprint_no']}/pre").json()
    post = client.get(f"/api/assessments/{blueprint['blueprint_no']}/post").json()

    assert pre["variant"] == "A"
    assert post["variant"] == "B"
    pre_numbers = {item["question_no"] for item in pre["questions"]}
    post_numbers = {item["question_no"] for item in post["questions"]}
    assert pre_numbers.isdisjoint(post_numbers)
    for question in pre["questions"]:
        assert "answer_key" not in question
        assert "explanation" not in question
    assert "待评分" in pre["notice"]


def test_submit_pre_and_post_and_read_progress(client, db_session):
    blueprint = _blueprint(client)
    blueprint_no = blueprint["blueprint_no"]

    pre_form, pre_answers = _answers(db_session, client, blueprint_no, "pre", correct=True)
    pre = client.post(
        f"/api/assessments/{blueprint_no}/pre/attempts", json={"answers": pre_answers}
    ).json()
    assert pre["total_score"] == 80.0
    assert pre["max_total"] == 80.0
    scores = {item["skill_type"]: item["score"] for item in pre["skills"]}
    assert scores == {"listening": 30.0, "reading": 30.0, "vocabulary": 20.0}
    assert pre["pending_skills"] == ["speaking", "writing"]
    assert pre["scale_id"] == "CET6-710"

    detail = client.get(
        f"/api/assessments/attempts/{pre['test_attempt_no']}"
    ).json()
    assert len(detail["answers"]) == 5
    subjective = [
        item for item in detail["answers"] if item["content_type"] == "subjective"
    ]
    assert subjective
    assert all(item["is_correct"] is None for item in subjective)

    _, post_answers = _answers(db_session, client, blueprint_no, "post", correct=False)
    post = client.post(
        f"/api/assessments/{blueprint_no}/post/attempts", json={"answers": post_answers}
    ).json()
    assert post["total_score"] == 0.0

    progress = client.get("/api/progress", params={"exam_track": "CET6"}).json()
    assert progress["pre"]["total_score"] == 80.0
    assert progress["post"]["total_score"] == 0.0
    assert progress["delta"]["total_delta"] == -80.0
    assert progress["delta"]["skills"]["listening"]["delta"] == -30.0
    assert progress["delta"]["skills"]["reading"]["delta"] == -30.0
    assert progress["delta"]["skills"]["vocabulary"]["delta"] == -20.0
    assert progress["scale_id"] == "CET6-710"
    assert "口语" in progress["notice"]


def test_tracks_are_reported_separately(client, db_session):
    blueprint = _blueprint(client)
    _, answers = _answers(db_session, client, blueprint["blueprint_no"], "pre", correct=True)
    client.post(
        f"/api/assessments/{blueprint['blueprint_no']}/pre/attempts",
        json={"answers": answers},
    )

    cet6 = client.get("/api/progress", params={"exam_track": "CET6"}).json()
    cet4 = client.get("/api/progress", params={"exam_track": "CET4"}).json()
    ielts = client.get("/api/progress", params={"exam_track": "IELTS"}).json()
    assert cet6["pre"] is not None
    assert cet4["pre"] is None
    assert ielts["pre"] is None
    assert cet4["scale_id"] == "CET4-710"
    assert ielts["scale_id"] == "IELTS-9"

    overview = client.get("/api/progress/overview").json()
    assert [item["exam_track"] for item in overview] == ["CET4", "CET6", "IELTS"]


def test_submit_rejects_foreign_question(client):
    blueprint = _blueprint(client)
    response = client.post(
        f"/api/assessments/{blueprint['blueprint_no']}/pre/attempts",
        json={"answers": [{"question_no": "QST-2099-0001", "answer": "A"}]},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "答案中包含不属于本试卷的题目"


def test_unknown_blueprint_returns_404(client):
    response = client.get("/api/assessments/ABP-2099-9999/pre")
    assert response.status_code == 404
    assert response.json()["detail"] == "测评蓝图不存在"
