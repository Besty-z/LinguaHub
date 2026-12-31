from pathlib import Path

from sqlalchemy import select

from app.config import settings
from app.models import ExerciseQuestion

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"0" * 64


def _online_mistake_no(client, db_session) -> str:
    """通过练习答错生成一条线上错题，复用已有的练习题数据。"""

    question = client.get(
        "/api/practice/questions", params={"skill": "listening", "exam_track": "CET6"}
    ).json()[0]
    answer_key = db_session.execute(
        select(ExerciseQuestion.answer_key).where(
            ExerciseQuestion.question_no == question["question_no"]
        )
    ).scalar_one()
    wrong = "D" if str(answer_key).upper() != "D" else "A"
    result = client.post(
        f"/api/practice/questions/{question['question_no']}/attempts",
        json={"answer": wrong},
    ).json()
    assert result["mistake_no"]
    return result["mistake_no"]


def _create_offline(client, **overrides) -> dict:
    payload = {"title": "六级翻译：被动语态错用", "skill_type": "writing", "note": "中文句式直译"}
    payload.update(overrides)
    response = client.post("/api/mistakes/offline", json=payload)
    assert response.status_code == 200, response.text
    return response.json()


def _other_learner_headers(client) -> dict:
    registered = client.post(
        "/api/auth/register",
        json={"display_name": "另一位同学", "email": "other.mistake@example.com", "password": "passw0rd-long"},
    )
    assert registered.status_code == 201
    return {"Authorization": f"Bearer {registered.json()['access_token']}"}


def test_offline_mistake_create_and_filter_by_source(client, db_session):
    created = _create_offline(client)
    assert created["source"] == "offline"
    assert created["mistake_no"].startswith("MIS-")
    assert created["status"] == "new"
    assert created["wrong_count"] == 1
    assert created["title"] == "六级翻译：被动语态错用"
    assert created["skill_type"] == "writing"
    assert created["note"] == "中文句式直译"
    assert created["question"] is None
    assert created["photo_url"] is None

    online_no = _online_mistake_no(client, db_session)

    offline_rows = client.get("/api/mistakes", params={"source": "offline"}).json()
    assert [row["mistake_no"] for row in offline_rows] == [created["mistake_no"]]
    assert offline_rows[0]["question"] is None

    online_rows = client.get("/api/mistakes", params={"source": "online"}).json()
    assert online_no in {row["mistake_no"] for row in online_rows}
    assert all(row["source"] == "online" for row in online_rows)
    assert all(row["question"] for row in online_rows)

    invalid = client.get("/api/mistakes", params={"source": "paper"})
    assert invalid.status_code == 400
    assert invalid.json()["detail"] == "错题来源无效"


def test_offline_mistake_validates_title_and_skill(client):
    blank = client.post(
        "/api/mistakes/offline", json={"title": "   ", "skill_type": "writing"}
    )
    assert blank.status_code == 400
    assert blank.json()["detail"] == "请填写错题标题"

    bad_skill = client.post(
        "/api/mistakes/offline", json={"title": "阅读长难句", "skill_type": "grammar"}
    )
    assert bad_skill.status_code == 400
    assert bad_skill.json()["detail"] == "技能类型无效"

    bad_photo = client.post(
        "/api/mistakes/offline",
        json={"title": "阅读长难句", "skill_type": "reading", "photo_url": "https://evil.example.com/a.png"},
    )
    assert bad_photo.status_code == 400
    assert bad_photo.json()["detail"] == "附件地址必须为站内地址"


def test_offline_photo_upload_and_reject_invalid_type(client):
    uploaded = client.post(
        "/api/mistakes/offline/photo",
        files={"file": ("错题照片.png", PNG_BYTES, "image/png")},
    )
    assert uploaded.status_code == 200, uploaded.text
    photo_url = uploaded.json()["photo_url"]
    assert photo_url.startswith("/media/mistakes/")
    assert photo_url.endswith(".png")
    # 文件名必须是随机 UUID，不使用用户原始文件名
    assert "错题照片" not in photo_url

    saved = Path(settings.media_dir) / photo_url.removeprefix("/media/")
    try:
        assert saved.is_file()
        created = _create_offline(client, photo_url=photo_url)
        assert created["photo_url"] == photo_url
    finally:
        saved.unlink(missing_ok=True)

    invalid_type = client.post(
        "/api/mistakes/offline/photo",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert invalid_type.status_code == 400
    assert invalid_type.json()["detail"] == "只支持 JPG、PNG、WEBP 图片或 PDF 文档"

    too_large = client.post(
        "/api/mistakes/offline/photo",
        files={"file": ("big.png", PNG_BYTES + b"0" * (10 * 1024 * 1024), "image/png")},
    )
    assert too_large.status_code == 400
    assert too_large.json()["detail"] == "附件大小不能超过 10MB"


def test_offline_mistake_accepts_pdf_attachment(client):
    """线下错题除拍照外，还允许从文件夹上传 PDF 附件。"""

    pdf_url = client.post(
        "/api/mistakes/offline/photo",
        files={"file": ("错题整理.pdf", b"%PDF-1.4 test", "application/pdf")},
    )
    assert pdf_url.status_code == 200, pdf_url.text
    url = pdf_url.json()["photo_url"]
    assert url.startswith("/media/mistakes/")
    assert url.endswith(".pdf")
    saved = Path(settings.media_dir) / url.removeprefix("/media/")
    try:
        assert saved.is_file()
        created = _create_offline(client, photo_url=url)
        assert created["photo_url"] == url
    finally:
        saved.unlink(missing_ok=True)


def test_delete_offline_mistake_and_forbid_online(client, db_session):
    offline_no = _create_offline(client)["mistake_no"]
    deleted = client.delete(f"/api/mistakes/{offline_no}")
    assert deleted.status_code == 200
    assert deleted.json() == {"mistake_no": offline_no, "deleted": True}
    assert offline_no not in {
        row["mistake_no"] for row in client.get("/api/mistakes", params={"source": "offline"}).json()
    }

    online_no = _online_mistake_no(client, db_session)
    refused = client.delete(f"/api/mistakes/{online_no}")
    assert refused.status_code == 400
    assert refused.json()["detail"] == "线上错题不能手动删除"


def test_update_offline_mistake_fields(client):
    offline_no = _create_offline(client)["mistake_no"]
    updated = client.patch(
        f"/api/mistakes/{offline_no}",
        json={"status": "reviewing", "title": "六级翻译：时态混用", "note": "过去完成时用错", "skill_type": "translation"},
    )
    assert updated.status_code == 400
    assert updated.json()["detail"] == "技能类型无效"

    changed = client.patch(
        f"/api/mistakes/{offline_no}",
        json={"status": "cleared", "title": "六级翻译：时态混用", "note": "过去完成时用错", "skill_type": "reading"},
    )
    assert changed.status_code == 200
    body = changed.json()
    assert body["status"] == "cleared"
    assert body["title"] == "六级翻译：时态混用"
    assert body["note"] == "过去完成时用错"
    assert body["skill_type"] == "reading"


def test_other_learner_cannot_touch_offline_mistake(client):
    offline_no = _create_offline(client)["mistake_no"]
    headers = _other_learner_headers(client)

    assert client.get(f"/api/mistakes/{offline_no}", headers=headers).status_code == 404
    assert (
        client.patch(f"/api/mistakes/{offline_no}", json={"status": "cleared"}, headers=headers).status_code
        == 404
    )
    assert client.delete(f"/api/mistakes/{offline_no}", headers=headers).status_code == 404
    assert client.get("/api/mistakes", params={"source": "offline"}, headers=headers).json() == []


def test_offline_mistake_pin_sorts_first_and_online_cannot_pin(client, db_session):
    older = _create_offline(client, title="较早期记录的线下错题")
    newer = _create_offline(client, title="较新记录的线下错题")
    assert older["pinned"] is False

    default_order = [
        row["mistake_no"] for row in client.get("/api/mistakes", params={"source": "offline"}).json()
    ]
    assert default_order == [newer["mistake_no"], older["mistake_no"]]

    pinned = client.patch(f"/api/mistakes/{older['mistake_no']}", json={"pinned": True})
    assert pinned.status_code == 200, pinned.text
    assert pinned.json()["pinned"] is True

    rows = client.get("/api/mistakes", params={"source": "offline"}).json()
    assert [row["mistake_no"] for row in rows] == [older["mistake_no"], newer["mistake_no"]]
    assert rows[0]["pinned"] is True

    unpinned = client.patch(f"/api/mistakes/{older['mistake_no']}", json={"pinned": False})
    assert unpinned.json()["pinned"] is False
    assert [
        row["mistake_no"] for row in client.get("/api/mistakes", params={"source": "offline"}).json()
    ] == [newer["mistake_no"], older["mistake_no"]]

    online_no = _online_mistake_no(client, db_session)
    refused = client.patch(f"/api/mistakes/{online_no}", json={"pinned": True})
    assert refused.status_code == 400
    assert refused.json()["detail"] == "线上错题不能置顶"
