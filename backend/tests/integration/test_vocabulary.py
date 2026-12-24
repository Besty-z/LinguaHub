def test_search_favorite_and_review_flow(client):
    results = client.get("/api/vocabulary/search", params={"q": "mitigate"}).json()
    assert len(results) == 1
    entry = results[0]
    assert entry["definitions"]
    assert entry["saved"] is False

    no = entry["vocabulary_no"]
    favorite = client.post(f"/api/vocabulary/{no}/favorite").json()
    assert favorite["saved"] is True
    assert favorite["status"] == "new"

    # 重复收藏应保持幂等
    assert client.post(f"/api/vocabulary/{no}/favorite").status_code == 200

    review = client.get("/api/vocabulary/review").json()
    assert [item["vocabulary_no"] for item in review] == [no]

    updated = client.patch(
        f"/api/vocabulary/review/{no}", json={"status": "mastered"}
    ).json()
    assert updated["status"] == "mastered"

    removed = client.delete(f"/api/vocabulary/{no}/favorite").json()
    assert removed["saved"] is False
    assert client.get("/api/vocabulary/review").json() == []


def test_update_status_requires_favorite(client):
    results = client.get("/api/vocabulary/search", params={"q": "coherent"}).json()
    no = results[0]["vocabulary_no"]
    response = client.patch(
        f"/api/vocabulary/review/{no}", json={"status": "reviewing"}
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "该单词尚未收藏"


def test_favorite_unknown_word_returns_404(client):
    response = client.post("/api/vocabulary/VOC-2099-9999/favorite")
    assert response.status_code == 404
    assert response.json()["detail"] == "单词不存在"


def test_search_filters_by_exam_and_frequency(client):
    cet6_high = client.get(
        "/api/vocabulary/search", params={"exam": "CET6", "frequency": "high"}
    ).json()
    assert cet6_high
    assert all("CET6" in item["exam_tracks"] for item in cet6_high)
    assert all(item["frequency"] == "high" for item in cet6_high)

    ielts_low = client.get(
        "/api/vocabulary/search", params={"exam": "IELTS", "frequency": "low"}
    ).json()
    assert ielts_low
    assert all(
        "IELTS" in item["exam_tracks"] and item["frequency"] == "low"
        for item in ielts_low
    )

    cet4 = client.get("/api/vocabulary/search", params={"exam": "CET4"}).json()
    assert {item["frequency"] for item in cet4} == {"high", "medium", "low"}

    keyword_filtered = client.get(
        "/api/vocabulary/search", params={"q": "a", "exam": "IELTS", "frequency": "high"}
    ).json()
    assert keyword_filtered
    assert all("IELTS" in item["exam_tracks"] for item in keyword_filtered)

    assert client.get("/api/vocabulary/search", params={"exam": "TOEFL"}).status_code == 422


def test_search_by_chinese_definition(client):
    results = client.get("/api/vocabulary/search", params={"q": "可持续"}).json()
    assert any(item["lemma"] == "sustainable" for item in results)
