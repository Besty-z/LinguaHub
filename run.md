# EnglishLearn 本地运行说明

## 后端 API（网页优先阶段）

### 环境要求

- Python 3.12
- Docker Desktop 与 Docker Compose

### 首次启动

在仓库根目录执行：

```powershell
docker compose -f backend/docker-compose.yml up -d db test-db
py -3.12 -m venv backend/.venv
backend/.venv/Scripts/python -m pip install -e "backend[dev]" -i https://mirrors.aliyun.com/pypi/simple/
Copy-Item backend/.env.example backend/.env
```

若 PowerShell 的虚拟环境命令无法解析，可直接运行 `backend/.venv/Scripts/python.exe`。

### 数据库迁移与服务启动

```powershell
Set-Location backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

API 文档：`http://127.0.0.1:8000/docs`  
健康检查：`http://127.0.0.1:8000/api/v1/health`

### 开发环境学习者请求

登录/认证方式尚未确认。当前仅在 `EL_ENVIRONMENT=development` 下开放开发学习者创建接口；个人数据接口需传 `X-EL-Dev-Learner-No: <学习者业务编号>`，并且路径中的学习者编号必须匹配。该开发请求头不是认证机制，生产环境个人数据接口默认返回 503，不能用于线上。

### 测试

```powershell
Set-Location backend
$env:EL_TEST_DATABASE_URL = "postgresql+psycopg://englishlearn:englishlearn@localhost:55433/englishlearn_test"
.\.venv\Scripts\pytest.exe
```

集成测试仅允许连接数据库名 `englishlearn_test`，通过 `backend/docker-compose.yml` 的独立测试数据库运行。

### 迁移回滚

```powershell
Set-Location backend
.\.venv\Scripts\alembic.exe downgrade -1
```

该命令会回退当前连接数据库的一次 schema migration。确认 `EL_DATABASE_URL` 指向本地开发库后再运行。

