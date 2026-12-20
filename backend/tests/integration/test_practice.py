from sqlalchemy import select

from app.models import ExerciseQuestion


def _first_listening(client):
    data = client.get(
        "/api/practice/questions", params={"skill": "listening", "exam_track": "CET6"}
    ).json()
    assert data
    return data[0]


def _answer_key(db, question_no):
    return db.execute(
        select(ExerciseQuestion.answer_key).where(
            ExerciseQuestion.question_no == question_no
        )
    ).scalar_one()


def test_listening_questions_expose_segments_and_audio(client):
    question = _first_listening(client)
    assert question["segments"]
    assert question["audio_url"].startswith("/media/listening/")
    for segment in question["segments"]:
        assert segment["end_ms"] > segment["start_ms"]
        assert segment["text"].strip()


def test_listening_detail_and_mark_toggle(client):
    question = _first_listening(client)
    question_no = question["question_no"]
    detail = client.get(f"/api/practice/listening/{question_no}").json()
    assert detail["question"]["question_no"] == question_no
    assert detail["marked_positions"] == []

    marked = client.post(
        f"/api/practice/listening/{question_no}/marks",
        json={"segment_position": 0, "marked": True, "note": "连读没听清"},
    )
    assert marked.status_code == 200
    assert marked.json()["marked_positions"] == [0]
    assert marked.json()["marks"][0]["note"] == "连读没听清"

    replayed = client.get(f"/api/practice/listening/{question_no}").json()
    assert replayed["marked_positions"] == [0]

    unmarked = client.post(
        f"/api/practice/listening/{question_no}/marks",
        json={"segment_position": 0, "marked": False},
    )
    assert unmarked.json()["marked_positions"] == []

    invalid = client.post(
        f"/api/practice/listening/{question_no}/marks",
        json={"segment_position": 99, "marked": True},
    )
    assert invalid.status_code == 400
    assert invalid.json()["detail"] == "句段序号不存在"


def test_wrong_answer_creates_mistake_and_retry_clears(client, db_session):
    question = _first_listening(client)
    question_no = question["question_no"]
    correct = _answer_key(db_session, question_no)
    wrong = "D" if correct.upper() != "D" else "A"

    result = client.post(
        f"/api/practice/questions/{question_no}/attempts", json={"answer": wrong}
    ).json()
    assert result["is_correct"] is False
    assert result["score"] == 0
    assert result["mistake_no"]
    assert result["explanation"]

    mistakes = client.get("/api/mistakes", params={"status": "new"}).json()
    assert any(item["mistake_no"] == result["mistake_no"] for item in mistakes)
    assert mistakes[0]["question"]["answer_key"] == correct

    retry = client.post(
        f"/api/mistakes/{result['mistake_no']}/retry", json={"answer": correct}
    ).json()
    assert retry["is_correct"] is True
    assert retry["status"] == "cleared"


def test_correct_answer_scores_without_mistake(client, db_session):
    question = _first_listening(client)
    correct = _answer_key(db_session, question["question_no"])
    result = client.post(
        f"/api/practice/questions/{question['question_no']}/attempts",
        json={"answer": correct},
    ).json()
    assert result["is_correct"] is True
    assert result["mistake_no"] is None
    assert result["score"] == result["score_value"]


def test_subjective_practice_is_pending_review_and_writing_can_be_scored(client):
    questions = client.get(
        "/api/practice/questions", params={"skill": "writing", "exam_track": "CET6"}
    ).json()
    assert questions
    result = client.post(
        f"/api/practice/questions/{questions[0]['question_no']}/attempts",
        json={"answer": "This is a short draft answer."},
    ).json()
    assert result["status"] == "pending_review"
    assert result["score"] is None
    assert "作文已保存" in result["message"]


def test_unknown_question_returns_chinese_404(client):
    response = client.get("/api/practice/questions/QST-2099-0001")
    assert response.status_code == 404
    assert response.json()["detail"] == "题目不存在或已下线"
