# EnglishLearn 运行说明

项目由 FastAPI 后端、React/Vite 前端和 PostgreSQL 数据库组成。以下命令均以仓库根目录为起点。

## 1. 首次准备

要求：Docker 或本机 PostgreSQL、Python 3.12、Node.js 20+。

```powershell
Copy-Item .env.example .env
docker compose -f backend/docker-compose.yml up -d db test-db
```

### 方案 B：不用 Docker，使用本机 PostgreSQL

先安装并启动 PostgreSQL，然后创建项目账号和数据库。默认连接配置如下：

```text
主机：127.0.0.1
端口：55432
用户：englishlearn
密码：englishlearn
开发库：lingualab_el
测试库：englishlearn_test
```

使用 PostgreSQL 管理员账号执行：

```sql
CREATE USER englishlearn WITH PASSWORD 'englishlearn' CREATEDB;
CREATE DATABASE lingualab_el OWNER englishlearn;
CREATE DATABASE englishlearn_test OWNER englishlearn;
```

如果本机 PostgreSQL 使用其他端口、账号或密码，修改根目录 `.env` 中的 `DATABASE_URL` 和 `TEST_DATABASE_URL`。

后端安装依赖并初始化数据库：

```powershell
Set-Location backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -i https://mirrors.aliyun.com/pypi/simple/ -e ".[dev]"
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.seed --reset
Set-Location ..
```

以后切换分支、拉取更新或数据库容器重建后，先执行迁移；如果需要恢复演示数据，再执行种子重置：

```powershell
Set-Location backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.seed --reset
Set-Location ..
```

前端安装依赖：

```powershell
Set-Location web
npm install
Set-Location ..
```

## 2. 日常启动

Docker 方案启动数据库：

```powershell
docker compose -f backend/docker-compose.yml up -d db test-db
```

不用 Docker 时，确认本机 PostgreSQL 服务已启动即可，不需要执行上面的 Docker 命令。

无论使用 Docker 还是本机 PostgreSQL，启动后端前都必须确保数据库已完成迁移：

```powershell
Set-Location backend
.\.venv\Scripts\alembic.exe upgrade head
```

分别打开两个终端。

终端 1，启动后端：

```powershell
Set-Location backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

终端 2，启动前端：

```powershell
Set-Location web
npm run dev
```

访问：

- 前端：http://127.0.0.1:5173
- 后端健康检查：http://127.0.0.1:8000/api/health
- 后端接口文档：http://127.0.0.1:8000/docs

停止数据库：

```powershell
docker compose -f backend/docker-compose.yml down
```

## 3. 环境变量

根目录 `.env` 用于后端和本地开发配置。前端真实请求后端时，在 `web/.env` 中同时设置：

```env
VITE_API_BASE=http://127.0.0.1:8000
VITE_API_BASE_URL=http://127.0.0.1:8000
```

两项都留空时，计划模块使用浏览器 `localStorage` fixture；其他页面默认请求 `http://127.0.0.1:8000`。

AI 口语陪练需要在根目录 `.env` 配置 `LLM_BASE_URL`、`LLM_MODEL`、`LLM_API_KEY`；未配置时接口会返回“AI 口语服务尚未配置，请联系管理员”。真实密钥不得提交到 Git。

结束会话后可调用 `POST /api/speaking/sessions/{sessionNo}/score` 流式生成文字形成性评分；评分记录追加到 SpeakingFeedback 并可在历史详情回看。评分四项各 0–5、总分 /20，不评价发音、不映射雅思或四六级官方成绩。当前环境未配置真实模型。

重置演示数据：

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m app.seed --reset
```

## 4. 测试与构建

后端（需要测试数据库）：

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\ruff.exe check app tests
```

前端：

```powershell
Set-Location web
npm test
npm run typecheck
npm run build
npm run e2e
```

`npm run e2e` 会按 `web/playwright.config.ts` 自动启动隔离的前后端（API 8001、网页 5174），并将截图和报告写入 `web/test-results/`。测试数据库固定为专用 `lingualab_el_e2e`（默认使用 `TEST_DATABASE_URL` 的 PostgreSQL 服务），每次运行仅删除并重建此库；普通开发数据库和自助注册账号不会被测试初始化清除。自定义连接时可在 `.env` 设置 `TEST_DATABASE_URL`，或显式设置指向数据库名 `lingualab_el_e2e` 的 `E2E_DATABASE_URL`。

## 5. 关键目录

```text
backend/app/       后端路由、模型、服务和种子数据
backend/migrations 数据库迁移
backend/tests/     后端单元与集成测试
web/src/           前端页面、组件和 API 适配器
web/e2e/           Playwright 端到端测试
pmdocs/EL/         项目需求、任务和验收文档
```
