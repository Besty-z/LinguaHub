def test_register_login_and_authenticated_learner(client):
    registered = client.post(
        "/api/auth/register",
        json={"display_name": "新同学", "email": " New.Student@example.com ", "password": "passw0rd-long"},
    )
    assert registered.status_code == 201
    account = registered.json()
    assert account["email"] == "new.student@example.com"
    assert account["learner_no"].startswith("LRN-")
    assert account["access_token"]

    me = client.get("/api/me", headers={"Authorization": f"Bearer {account['access_token']}"})
    assert me.status_code == 200
    assert me.json() == {"learner_no": account["learner_no"], "display_name": "新同学"}

    login = client.post(
        "/api/auth/login", json={"email": "NEW.STUDENT@example.com", "password": "passw0rd-long"}
    )
    assert login.status_code == 200
    assert login.json()["learner_no"] == account["learner_no"]


def test_registration_rejects_duplicate_email_and_weak_password(client):
    payload = {"display_name": "学习者", "email": "duplicate@example.com", "password": "strong-pass-8"}
    assert client.post("/api/auth/register", json=payload).status_code == 201
    duplicate = client.post("/api/auth/register", json=payload)
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "该邮箱已注册，请直接登录"

    weak = client.post(
        "/api/auth/register",
        json={"display_name": "弱密码", "email": "weak@example.com", "password": "short"},
    )
    assert weak.status_code == 422


def test_login_rejects_wrong_password(client):
    client.post(
        "/api/auth/register",
        json={"display_name": "学习者", "email": "wrong-pass@example.com", "password": "correct-pass-8"},
    )
    response = client.post(
        "/api/auth/login", json={"email": "wrong-pass@example.com", "password": "incorrect"}
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "邮箱或密码错误"


def test_password_reset_token_is_single_use_and_changes_password(client):
    registered = client.post(
        "/api/auth/register",
        json={"display_name": "找回用户", "email": "reset@example.com", "password": "old-password-8"},
    )
    requested = client.post(
        "/api/auth/password-reset/request", json={"email": "reset@example.com"}
    )
    assert requested.status_code == 200
    assert requested.json()["message"] == "如果该邮箱已注册，我们会发送密码重置说明"
    token = requested.json()["debug_token"]

    changed = client.post(
        "/api/auth/password-reset/confirm",
        json={"token": token, "new_password": "new-password-8"},
    )
    assert changed.status_code == 200
    assert changed.json()["message"] == "密码已重置，请使用新密码登录"
    assert client.post(
        "/api/auth/login", json={"email": "reset@example.com", "password": "new-password-8"}
    ).status_code == 200
    revoked = client.get(
        "/api/me", headers={"Authorization": f"Bearer {registered.json()['access_token']}"}
    )
    assert revoked.status_code == 401
    assert revoked.json()["detail"] == "登录已失效，请重新登录"
    reused = client.post(
        "/api/auth/password-reset/confirm",
        json={"token": token, "new_password": "another-password-8"},
    )
    assert reused.status_code == 400
    assert reused.json()["detail"] == "重置链接已失效，请重新申请"


def test_registration_rate_limit_returns_429(client):
    for attempt in range(5):
        response = client.post(
            "/api/auth/register",
            json={
                "display_name": f"限流测试{attempt}",
                "email": f"rate-{attempt}@example.com",
                "password": "strong-pass-8",
            },
        )
        assert response.status_code == 201

    limited = client.post(
        "/api/auth/register",
        json={"display_name": "超限用户", "email": "rate-over@example.com", "password": "strong-pass-8"},
    )
    assert limited.status_code == 429
    assert limited.json()["detail"] == "操作太频繁，请 15 分钟后再试"
