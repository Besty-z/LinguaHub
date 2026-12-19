def test_list_resources_filters_by_track_and_skill(client):
    response = client.get("/api/resources", params={"exam_track": "IELTS", "skill": "listening"})
    assert response.status_code == 200
    data = response.json()
    assert data
    for item in data:
        assert "IELTS" in item["exam_tracks"]
        assert "listening" in item["skill_types"]


def test_list_resources_rejects_invalid_track(client):
    response = client.get("/api/resources", params={"exam_track": "GRE"})
    assert response.status_code == 400
    assert response.json()["detail"] == "考试方向无效"


def test_resource_detail_shows_source_and_usage_conditions(client):
    listing = client.get("/api/resources").json()
    resource_no = listing[0]["resource_no"]
    response = client.get(f"/api/resources/{resource_no}")
    assert response.status_code == 200
    detail = response.json()
    assert detail["source_name"]
    assert detail["access_method"] in {"link", "hosted"}
    assert detail["permission_note"]
    assert "questions" in detail


def test_resource_questions_hide_answer_key(client):
    detail = client.get("/api/resources/RES-2026-0001").json()
    assert detail["questions"]
    for question in detail["questions"]:
        assert "answer_key" not in question
        assert "explanation" not in question


def test_unknown_resource_returns_chinese_404(client):
    response = client.get("/api/resources/RES-2099-9999")
    assert response.status_code == 404
    assert response.json()["detail"] == "资料不存在或已下架"
