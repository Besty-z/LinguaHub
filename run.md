# LinguaHub 运行说明（EL 学习模块）

本文件说明学习练习、资料与测评模块（TASK-EL-003）的运行、测试与验证方式。学习总览与学习计划页面由网页负责人维护，本模块不修改其文件。

## 1. 目录结构

```text
LinguaHub/
├── AGENTS.md              # 项目协作规则
├── run.md                 # 本文件
├── pmdocs/EL/             # 澄清、需求、本体、页面、PRD、任务、检查与场景文档
├── backend/               # FastAPI + SQLAlchemy + Alembic（本模块所需接口）
│   ├── app/               # 路由、模型、服务、种子数据
│   ├── migrations/        # Alembic 迁移
│   ├── media/listening/   # 运行时生成的合成听力音频（不提交）
│   └── tests/             # 单元测试 + 真实 PostgreSQL 集成测试
└── web/                   # React + TypeScript + Vite 学习模块页面
    ├── src/pages/         # 听力、阅读、写作、口语、词汇、错题、资料、测评、进展
    ├── src/components/    # 逐句播放器、公共状态组件
    ├── src/logic/         # 可单测的纯逻辑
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

### 方式 A：Docker Compose（推荐给其他成员）

由后端负责人维护的 Compose 服务暴露 5432 或 55432，然后创建角色与库：

```sql
CREATE ROLE el_app LOGIN PASSWORD 'el_app_pwd' CREATEDB;
CREATE DATABASE lingualab_el OWNER el_app;
```

> 集成测试使用 `TEST_DATABASE_URL` 连接同一实例的 `postgres` 库，并自动创建/删除 `lingualab_el_test` 与 `lingualab_el_migration`，因此 `el_app` 需要 `CREATEDB` 权限。

### 方式 B：本地二进制（本机实际使用）

1. 获取 PostgreSQL 16 Windows 二进制（本机使用 zonky embedded-postgres 的 Windows 包）。
2. **解压到纯 ASCII 路径**，例如 `C:\Users\<用户>\AppData\Local\Temp\el-pg\pgsql`；放在含中文的目录会导致 `initdb` 引导阶段编码错误。
3. 初始化并启动：

```powershell
& "$env:TEMP\el-pg\pgsql\bin\initdb.exe" -D "$env:TEMP\el-pg\data" -U postgres -A trust -E UTF8 --locale=C
& "$env:TEMP\el-pg\pgsql\bin\postgres.exe" -D "$env:TEMP\el-pg\data" -p 55432 -h 127.0.0.1
```

4. 用任意 PostgreSQL 客户端创建角色与库（上述 SQL），或执行：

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
cd backend
py -3.12 -m venv ..\.venv
..\.venv\Scripts\python.exe -m pip install -i https://mirrors.aliyun.com/pypi/simple/ -r requirements.txt
..\.venv\Scripts\python.exe -m alembic upgrade head
..\.venv\Scripts\python.exe -m app.seed --reset
..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- 健康检查：`GET http://127.0.0.1:8000/api/health`
- 接口文档：`http://127.0.0.1:8000/docs`，契约快照：`backend/openapi.json`
- 种子数据：13 条资料、10 个词条、36 道题、3 份蓝图（四/六级与雅思各 A/B 卷）
- `--reset` 会清空并重建演示数据；不传则追加（重复执行会因学习者编号唯一而失败，演示环境请始终带 `--reset`）

### 环境变量（项目根目录 `.env`）

```text
DATABASE_URL=postgresql+psycopg://el_app:el_app_pwd@127.0.0.1:55432/lingualab_el
TEST_DATABASE_URL=postgresql+psycopg://el_app:el_app_pwd@127.0.0.1:55432/postgres
DEMO_LEARNER_NO=LRN-2026-0001
CORS_ORIGINS=http://127.0.0.1:5173,http://localhost:5173
```

第一版未接入登录，后端按 `DEMO_LEARNER_NO` 使用固定演示学习者；认证方案确认后替换 `get_learner` 依赖即可。

## 5. 前端启动

```powershell
cd web
npm install
npm run dev
```

访问 `http://127.0.0.1:5173`。前端通过 `VITE_API_BASE` 指定 API 地址，默认 `http://127.0.0.1:8000`。

## 6. 测试

```powershell
# 后端：单元 + 真实 PostgreSQL 集成 + 迁移上下滚动
cd backend
..\.venv\Scripts\python.exe -m pytest

# 前端：逻辑与中文标签映射单元测试
cd ..\web
npm test

# 类型检查与生产构建
npm run build

# 浏览器端到端实测（自动启动后端/前端，截图输出到 web/e2e/screenshots）
npm run e2e
```

E2E 覆盖：逐句播放与问题句标记持久化、查词收藏与生词状态、错题解析与重练、前后测 A/B 提交与分项结果、四六级成绩隔离、窄屏布局、资料详情来源、写作待评分提示、外部成绩录入/删除。

## 7. 数据与内容边界

- 听力音频为**合成提示音**，仅用于验证逐句播放与时间轴，不含真题录音。
- 题目、解析、词条均为自编示例；资料目录只登记来源名称与官方链接，不复制未授权原文。
- 口语与写作提交后只保存作答记录并标记「待评分」，系统不提供自动评分，也不显示自动得分。
- 外部考试成绩独立存储，学习进展页不将其与软件内前后测混算。

## 8. 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `initdb` 报 `invalid byte sequence for encoding "UTF8"` | 安装/数据目录含中文路径 | 换到纯 ASCII 路径重新初始化 |
| API 启动报连接失败 | PostgreSQL 未运行或端口不符 | 检查 55432 监听与 `DATABASE_URL` |
| 前端请求 CORS 失败 | 端口不在允许列表 | 在 `.env` 的 `CORS_ORIGINS` 增加来源 |
| 听力无声 | 浏览器自动播放限制 | 点击「播放全文」或任意句子触发用户手势 |
| 集成测试建库失败 | `el_app` 无 `CREATEDB` | 执行 `ALTER ROLE el_app CREATEDB` |
