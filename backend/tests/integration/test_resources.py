from pathlib import Path

from app.config import settings

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"0" * 64
PDF_BYTES = b"%PDF-1.4\n" + b"0" * 64


def _create_offline(client, **overrides) -> dict:
    payload = {
        "title": "六级真题阅读打印稿",
        "note": "第三篇错了两道细节题",
        "skill_types": ["reading"],
        "exam_tracks": ["CET6"],
    }
    payload.update(overrides)
    response = client.post("/api/resources/offline", json=payload)
    assert response.status_code == 200, response.text
    return response.json()


def _other_learner_headers(client) -> dict:
    registered = client.post(
        "/api/auth/register",
        json={"display_name": "另一位同学", "email": "other.resource@example.com", "password": "passw0rd-long"},
    )
    assert registered.status_code == 201
    return {"Authorization": f"Bearer {registered.json()['access_token']}"}


def test_list_resources_filters_by_track_and_skill(client):
    response = client.get("/api/resources", params={"exam_track": "IELTS", "skill": "listening"})
    assert response.status_code == 200
    data = response.json()
    assert data
    for item in data:
        assert "IELTS" in item["exam_tracks"]
        assert "listening" in item["skill_types"]
        assert item["source"] == "online"
        assert item["pinned"] is False
        assert item["file_url"] is None


def test_list_resources_rejects_invalid_track(client):
    response = client.get("/api/resources", params={"exam_track": "GRE"})
    assert response.status_code == 400
    assert response.json()["detail"] == "考试方向无效"


def test_list_resources_rejects_invalid_source(client):
    response = client.get("/api/resources", params={"source": "paper"})
    assert response.status_code == 400
    assert response.json()["detail"] == "资料类型无效"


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


def test_offline_resource_create_and_filter_by_source(client):
    created = _create_offline(client)
    assert created["source"] == "offline"
    assert created["resource_no"].startswith("RES-")
    assert created["title"] == "六级真题阅读打印稿"
    assert created["note"] == "第三篇错了两道细节题"
    assert created["skill_types"] == ["reading"]
    assert created["exam_tracks"] == ["CET6"]
    assert created["pinned"] is False
    assert created["file_url"] is None
    assert created["file_kind"] is None

    offline_rows = client.get("/api/resources", params={"source": "offline"}).json()
    assert [row["resource_no"] for row in offline_rows] == [created["resource_no"]]

    online_rows = client.get("/api/resources", params={"source": "online"}).json()
    assert created["resource_no"] not in {row["resource_no"] for row in online_rows}
    assert all(row["source"] == "online" for row in online_rows)


def test_offline_resource_validates_fields(client):
    blank = client.post(
        "/api/resources/offline", json={"title": "   ", "skill_types": [], "exam_tracks": []}
    )
    assert blank.status_code == 400
    assert blank.json()["detail"] == "请填写资料标题"

    bad_skill = client.post(
        "/api/resources/offline", json={"title": "阅读材料", "skill_types": ["grammar"]}
    )
    assert bad_skill.status_code == 400
    assert bad_skill.json()["detail"] == "技能类别无效"

    bad_track = client.post(
        "/api/resources/offline", json={"title": "阅读材料", "exam_tracks": ["GRE"]}
    )
    assert bad_track.status_code == 400
    assert bad_track.json()["detail"] == "考试方向无效"

    bad_file = client.post(
        "/api/resources/offline",
        json={"title": "阅读材料", "file_url": "https://evil.example.com/a.pdf"},
    )
    assert bad_file.status_code == 400
    assert bad_file.json()["detail"] == "文件地址必须为站内地址"

    traversal = client.post(
        "/api/resources/offline", json={"title": "阅读材料", "file_url": "/media/../secret.pdf"}
    )
    assert traversal.status_code == 400
    assert traversal.json()["detail"] == "文件地址必须为站内地址"


def test_offline_resource_file_upload_and_reject_invalid_type(client):
    uploaded = client.post(
        "/api/resources/offline/file",
        files={"file": ("阅读真题.png", PNG_BYTES, "image/png")},
    )
    assert uploaded.status_code == 200, uploaded.text
    body = uploaded.json()
    assert body["file_url"].startswith("/media/resources/")
    assert body["file_url"].endswith(".png")
    assert body["file_name"] == "阅读真题.png"
    assert body["file_kind"] == "image"
    # 磁盘文件名必须是随机 UUID，不使用用户原始文件名
    assert "阅读真题" not in body["file_url"]

    pdf = client.post(
        "/api/resources/offline/file",
        files={"file": ("讲义.pdf", PDF_BYTES, "application/pdf")},
    )
    assert pdf.status_code == 200, pdf.text
    assert pdf.json()["file_kind"] == "pdf"
    assert pdf.json()["file_url"].endswith(".pdf")

    saved = [Path(settings.media_dir) / item.removeprefix("/media/") for item in (body["file_url"], pdf.json()["file_url"])]
    try:
        assert all(path.is_file() for path in saved)
        created = _create_offline(client, **body)
        assert created["file_url"] == body["file_url"]
        assert created["file_name"] == body["file_name"]
        assert created["file_kind"] == "image"
        assert created["format"] == "图片"
    finally:
        for path in saved:
            path.unlink(missing_ok=True)

    invalid_type = client.post(
        "/api/resources/offline/file", files={"file": ("notes.txt", b"hello", "text/plain")}
    )
    assert invalid_type.status_code == 400
    assert invalid_type.json()["detail"] == "只支持 JPG、PNG、WEBP 图片或 PDF 文档"

    too_large = client.post(
        "/api/resources/offline/file",
        files={"file": ("big.pdf", PDF_BYTES + b"0" * (10 * 1024 * 1024), "application/pdf")},
    )
    assert too_large.status_code == 400
    assert too_large.json()["detail"] == "文件大小不能超过 10MB"


def test_online_resource_cannot_be_updated_or_deleted(client):
    listing = client.get("/api/resources", params={"source": "online"}).json()
    online_no = listing[0]["resource_no"]

    updated = client.patch(f"/api/resources/{online_no}", json={"title": "改个名字"})
    assert updated.status_code == 400
    assert updated.json()["detail"] == "线上资料不能修改"

    pinned = client.patch(f"/api/resources/{online_no}", json={"pinned": True})
    assert pinned.status_code == 400
    assert pinned.json()["detail"] == "线上资料不能修改"

    deleted = client.delete(f"/api/resources/{online_no}")
    assert deleted.status_code == 400
    assert deleted.json()["detail"] == "线上资料不能删除"

    missing = client.patch("/api/resources/RES-2099-9999", json={"title": "改个名字"})
    assert missing.status_code == 404
    assert missing.json()["detail"] == "资料不存在或已下架"


def test_offline_resource_pin_sorts_first_and_title_can_be_updated(client):
    older = _create_offline(client, title="较早上传的阅读材料")
    newer = _create_offline(client, title="较晚上传的阅读材料")

    default_order = [
        row["resource_no"] for row in client.get("/api/resources", params={"source": "offline"}).json()
    ]
    assert default_order == [newer["resource_no"], older["resource_no"]]

    pinned = client.patch(
        f"/api/resources/{older['resource_no']}", json={"pinned": True, "title": "打标后的阅读材料"}
    )
    assert pinned.status_code == 200, pinned.text
    assert pinned.json()["pinned"] is True
    assert pinned.json()["title"] == "打标后的阅读材料"

    pinned_order = client.get("/api/resources", params={"source": "offline"}).json()
    assert [row["resource_no"] for row in pinned_order] == [older["resource_no"], newer["resource_no"]]
    assert pinned_order[0]["pinned"] is True

    edited = client.patch(
        f"/api/resources/{older['resource_no']}",
        json={"note": "已整理成错题本", "skill_types": ["writing"], "exam_tracks": ["CET4", "CET6"]},
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["note"] == "已整理成错题本"
    assert edited.json()["skill_types"] == ["writing"]
    assert edited.json()["exam_tracks"] == ["CET4", "CET6"]

    unpinned = client.patch(f"/api/resources/{older['resource_no']}", json={"pinned": False})
    assert unpinned.json()["pinned"] is False
    assert [
        row["resource_no"] for row in client.get("/api/resources", params={"source": "offline"}).json()
    ] == [newer["resource_no"], older["resource_no"]]

    empty_title = client.patch(f"/api/resources/{older['resource_no']}", json={"title": "   "})
    assert empty_title.status_code == 400
    assert empty_title.json()["detail"] == "请填写资料标题"


def test_offline_resource_update_accepts_post_alias_for_miniprogram(client):
    """小程序 wx.request 不支持 PATCH，更新接口需保留 POST 别名。"""

    created = _create_offline(client, title="小程序置顶前的资料")
    pinned = client.post(f"/api/resources/{created['resource_no']}", json={"pinned": True})
    assert pinned.status_code == 200, pinned.text
    assert pinned.json()["pinned"] is True
    edited = client.post(
        f"/api/resources/{created['resource_no']}",
        json={"title": "小程序改名后的资料", "note": "来自小程序编辑"},
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["title"] == "小程序改名后的资料"
    assert edited.json()["note"] == "来自小程序编辑"


def test_delete_offline_resource(client):
    created = _create_offline(client)
    deleted = client.delete(f"/api/resources/{created['resource_no']}")
    assert deleted.status_code == 200
    assert deleted.json() == {"resource_no": created["resource_no"], "deleted": True}
    assert client.get("/api/resources", params={"source": "offline"}).json() == []
    assert client.delete(f"/api/resources/{created['resource_no']}").status_code == 404


def test_other_learner_cannot_touch_offline_resource(client):
    created = _create_offline(client)
    headers = _other_learner_headers(client)

    assert client.get("/api/resources", params={"source": "offline"}, headers=headers).json() == []
    assert client.post("/api/resources/offline", json={"title": "自己的资料"}, headers=headers).status_code == 200
    assert (
        client.patch(f"/api/resources/{created['resource_no']}", json={"pinned": True}, headers=headers).status_code
        == 404
    )
    assert client.delete(f"/api/resources/{created['resource_no']}", headers=headers).status_code == 404
    assert client.get(f"/api/resources/{created['resource_no']}", headers=headers).status_code == 404
    # 归属学习者自己仍能读到详情
    assert client.get(f"/api/resources/{created['resource_no']}").status_code == 200
