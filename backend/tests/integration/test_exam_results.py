def test_list_contains_seeded_external_result(client):
    data = client.get("/api/exam-results").json()
    assert data
    assert any(item["exam_track"] == "CET4" for item in data)


def test_create_and_delete_external_result(client):
    created = client.post(
        "/api/exam-results",
        json={
            "exam_track": "IELTS",
            "exam_date": "2026-11-01",
            "total_score": 6.5,
            "evidence_ref": "成绩单扫描件",
            "note": "仅作外部参考",
        },
    )
    assert created.status_code == 200
    body = created.json()
    assert body["result_no"].startswith("EXR-")
    assert body["scale_id"] == "IELTS-9"

    listing = client.get("/api/exam-results").json()
    assert any(item["result_no"] == body["result_no"] for item in listing)

    deleted = client.delete(f"/api/exam-results/{body['result_no']}")
    assert deleted.status_code == 200
    after = client.get("/api/exam-results").json()
    assert all(item["result_no"] != body["result_no"] for item in after)


def test_score_over_scale_is_rejected(client):
    response = client.post(
        "/api/exam-results",
        json={"exam_track": "CET4", "exam_date": "2026-11-01", "total_score": 800},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "成绩超出该考试量尺上限"


def test_delete_unknown_result_returns_404(client):
    response = client.delete("/api/exam-results/EXR-2099-9999")
    assert response.status_code == 404
    assert response.json()["detail"] == "成绩记录不存在"
