# LinguaHub 运行说明

本文件说明当前集成版本的网页（TASK-EL-001 + TASK-EL-003）、学习计划 API（TASK-EL-002）、数据库和测试运行方式。

## 1. 目录结构

```text
LinguaHub/
├── AGENTS.md              # 项目协作规则
├── run.md                 # 本文件
├── pmdocs/EL/             # 澄清、需求、本体、页面、PRD、任务、检查与场景文档
├── pmdocs/EL/adr/         # 技术决策记录（ADR-EL-001 技术栈与契约、ADR-EL-002 学习模块）
├── backend/               # FastAPI + SQLAlchemy + Alembic
│   ├── app/               # 路由、模型、服务、种子数据（含 plans 路由 TASK-EL-002）
│   ├── migrations/        # Alembic 迁移
│   ├── media/listening/   # 运行时生成的合成听力音频（不提交）
│   └── tests/             # 单元测试 + 真实 PostgreSQL 集成测试（含 plan_api 测试）
└── web/                   # React + TypeScript + Vite
    ├── src/
    │   ├── pages/         # 学习模块（听力、阅读、写作、口语、词汇、错题、资料、测评、进展）
    │   │                # + 计划模块（HomePage、PlanNewPage、PlanDetailPage、PlanEditPage）
    │   ├── plans/         # 计划模块：types / mapper / planNo / validation / api(fixture+http) / context / PlanForm
    │   ├── components/    # Layout、Card（TASK-EL-001 维护）+ SentencePlayer、Status、SubjectivePractice
    │   ├── i18n/          # 中文枚举映射（单一事实源）
    │   ├── logic/         # 学习模块可单测的纯逻辑
    │   └── __tests__/     # mapper / validation / api fixture 单元测试
    └── e2e/               # Playwright 浏览器实测与截图
```

## 2. 前置条件

| 依赖 | 版本 | 说明 |
| --- | --- | --- |
| Node.js | 20+（本机验证 26） | 前端开发与构建 |
| Python | 3.12 | 后端与测试（不用 3.14，避免依赖轮子缺失） |
| PostgreSQL | 16+ | 真实数据库；集成测试会新建临时库 |
| 浏览器 | Chromium（Playwright 自带） | 端到端实测 |

## 3. 数据库准备

默认连接串（可用 `.env` 覆盖）：

```text
postgresql+psycopg://el_app:el_app_pwd@127.0.0.1:55432/lingualab_el
```

### 方式 A：Docker Compose（推荐）

在仓库根目录启动开发库和隔离的测试库：

```powershell
docker compose -f backend/docker-compose.yml up -d db test-db
Copy-Item .env.example .env
```

Compose 会创建 `lingualab_el` 开发库和 `englishlearn_test` 测试库。集成测试只在测试库容器中创建和删除临时数据库，不会清理开发库。

### 方式 B：本地二进制（本机实际使用）

1. 获取 PostgreSQL 16 Windows 二进制（本机使用 zonky embedded-postgres 的 Windows 包）。
2. **解压到纯 ASCII 路径**，例如 `C:\Users\<用户>\AppData\Local\Temp\el-pg\pgsql`；放在含中文的目录会导致 `initdb` 引导阶段编码错误。
3. 初始化并启动：

```powershell
& "$env:TEMP\el-pg\pgsql\bin\initdb.exe" -D "$env:TEMP\el-pg\data" -U postgres -A trust -E UTF8 --locale=C
& "$env:TEMP\el-pg\pgsql\bin\postgres.exe" -D "$env:TEMP\el-pg\data" -p 55432 -h 127.0.0.1
```

4. 用任意 PostgreSQL 客户端创建角色与库：

```powershell
python - <<'PY'
import psycopg
conn = psycopg.connect("host=127.0.0.1 port=55432 user=postgres dbname=postgres")
conn.autocommit = True
cur = conn.cursor()
cur.execute("CREATE ROLE el_app LOGIN PASSWORD 'el_app_pwd' CREATEDB")
cur.execute("CREATE DATABASE lingualab_el OWNER el_app")
PY
```

> `postgres.exe` 需要常驻运行。若在受限制的终端里启动，请保持该终端进程存活，否则数据库会随进程树一起被回收。

## 4. 后端启动

```powershell
Set-Location backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -i https://mirrors.aliyun.com/pypi/simple/ -e ".[dev]"
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.seed --reset
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```

- 健康检查：`GET http://127.0.0.1:8000/api/health`
- 接口文档：`http://127.0.0.1:8000/docs`，契约快照：`backend/openapi.json`
- 种子数据：13 条资料、10 个词条、36 道题、3 份蓝图（四/六级与雅思各 A/B 卷）
- 计划 API：`/api/plans`（CRUD）+ `/api/overview`（学习总览），见 ADR-EL-001 §计划 API 契约
- `--reset` 会清空并重建演示数据；不传则追加（重复执行会因学习者编号唯一而失败，演示环境请始终带 `--reset`）

环境变量模板见仓库根目录 `.env.example`。

第一版未接入登录，后端按 `DEMO_LEARNER_NO` 使用固定演示学习者；认证方案确认后替换 `get_learner` 依赖即可。

## 5. 前端启动

```powershell
cd web
npm install
npm run dev
# 访问 http://localhost:5173
```

### 前端 API 适配器（fixture 默认 + HTTP 可切换）

默认使用 localStorage fixture（离线可用，后端未启动也能完整跑通计划流程）。接入真实后端时：

```powershell
Copy-Item .env.example .env
# 编辑 .env
VITE_API_BASE_URL=http://localhost:8000
npm run dev   # 自动走真实 HTTP，页面代码一行不改
```

工厂函数 `getPlanApi()` 在 `import.meta.env.VITE_API_BASE_URL` 为空时走 fixture（`localStorage['linguahub:plans']`），否则走 fetch HTTP。

### 前端路由

| 路径 | 模块 | 负责人 |
| --- | --- | --- |
| `/` | 学习总览（计划+技能+待复习） | TASK-EL-001 |
| `/plans/new`、`/plans/:planNo`、`/plans/:planNo/edit` | 计划创建/详情/修改 | TASK-EL-001 |
| `/practice/*`、`/vocabulary/*`、`/review/*`、`/resources/*`、`/assessments/*`、`/progress`、`/exam-results` | 学习模块 | TASK-EL-003 |

## 6. 测试

```powershell
# 后端：单元 + 真实 PostgreSQL 集成 + 迁移上下滚动
cd backend
\.venv\Scripts\python.exe -m pytest

# 前端：计划模块单元 + fixture 集成测试（Vitest）
cd ..\web
npm test            # 计划模块全部用例
npm run typecheck   # TypeScript strict 零告警
npm run build       # 类型检查 + vite build
npm run preview     # 本地预览 dist/

# 浏览器端到端实测（自动启动后端/前端，截图输出到 web/e2e/screenshots）
npm run e2e
```

前端 Vitest 测试文件：
- `src/plans/__tests__/mapper.test.ts` — 中文标签映射 + 量尺范围（16 用例）
- `src/plans/__tests__/validation.test.ts` — 表单校验空值/量尺/周数/时长（9 用例）
- `src/plans/__tests__/api.test.ts` — fixture 集成 create/list/get/update/overview/编号格式（7 用例）

## 7. ADR 参考

| 文档 | 说明 |
| --- | --- |
| `pmdocs/EL/adr/ADR-EL-001-tech-stack.md` | 技术栈选型、枚举契约、计划编号、API 契约 |
| `pmdocs/EL/adr/ADR-EL-002-learning-module.md` | 学习模块 |

## 8. 负责人 / 分支

| 任务 | 分支 | 负责人 |
| --- | --- | --- |
| TASK-EL-001 网页骨架 + 学习总览 + 计划流程 | `task-001-web-shell` | 人员 1 |
| TASK-EL-002 后端 API（FastAPI + PostgreSQL） | 合入 main | 人员 2 |
| TASK-EL-003 学习模块页面 | 合入 main | 人员 3 |
