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
    # 答对后不再自动移出，等学习者自行决定
    assert retry["status"] == "reviewing"

    cleared = client.patch(
        f"/api/mistakes/{result['mistake_no']}", json={"status": "cleared"}
    ).json()
    assert cleared["status"] == "cleared"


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


def test_question_list_exposes_type_and_translation(client):
    questions = client.get(
        "/api/practice/questions", params={"skill": "reading", "exam_track": "CET6"}
    ).json()
    assert questions
    for question in questions:
        assert question["question_type"] in ("long_reading", "paragraph_matching")
        assert question["translation"]
    assert {question["question_type"] for question in questions} == {
        "long_reading",
        "paragraph_matching",
    }


def test_question_list_filters_by_difficulty_and_type(client):
    base = {"skill": "reading", "exam_track": "CET6"}
    for level in ("easy", "medium", "hard"):
        filtered = client.get(
            "/api/practice/questions", params={**base, "difficulty": level}
        ).json()
        assert filtered
        assert all(question["difficulty"] == level for question in filtered)

    matching = client.get(
        "/api/practice/questions",
        params={**base, "question_type": "paragraph_matching"},
    ).json()
    assert matching
    assert all(question["question_type"] == "paragraph_matching" for question in matching)

    cloze = client.get(
        "/api/practice/questions",
        params={
            "skill": "vocabulary",
            "exam_track": "CET6",
            "question_type": "banked_cloze",
        },
    ).json()
    assert cloze
    assert all(question["question_type"] == "banked_cloze" for question in cloze)


def test_question_list_rejects_unknown_filters(client):
    bad_level = client.get(
        "/api/practice/questions",
        params={"skill": "reading", "exam_track": "CET6", "difficulty": "extreme"},
    )
    assert bad_level.status_code == 400
    assert bad_level.json()["detail"] == "难度无效"

    bad_type = client.get(
        "/api/practice/questions",
        params={"skill": "reading", "exam_track": "CET6", "question_type": "banked_cloze"},
    )
    assert bad_type.status_code == 400
    assert bad_type.json()["detail"] == "题型无效"


def test_writing_question_list_filters_translation(client):
    questions = client.get(
        "/api/practice/questions",
        params={"skill": "writing", "question_type": "translation"},
    ).json()
    assert questions
    assert {question["question_type"] for question in questions} == {"translation"}
    for question in questions:
        assert question["skill_type"] == "writing"
        assert question["content_type"] == "subjective"
        assert "翻译" in question["knowledge_tags"]
        assert question["guiding_points"]
        assert question["score_value"] == 10.0
        assert "answer_key" not in question
    assert {question["exam_track"] for question in questions} == {"CET4", "CET6", "IELTS"}


def test_writing_question_list_accepts_comma_separated_types(client):
    questions = client.get(
        "/api/practice/questions",
        params={
            "skill": "writing",
            "exam_track": "CET6",
            "question_type": "argumentative,expository,applied_writing",
        },
    ).json()
    assert questions
    types = {question["question_type"] for question in questions}
    assert types <= {"argumentative", "expository", "applied_writing"}
    assert "translation" not in types

    mixed = client.get(
        "/api/practice/questions",
        params={"skill": "writing", "question_type": "translation,applied_writing"},
    ).json()
    assert {question["question_type"] for question in mixed} == {"translation", "applied_writing"}


def test_question_list_rejects_invalid_type_in_comma_list(client):
    response = client.get(
        "/api/practice/questions",
        params={"skill": "writing", "question_type": "argumentative,poetry"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "题型无效"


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
