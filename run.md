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

AI 口语陪练和写作练习评分都使用后端 LLM 配置。根目录 `.env.example` 提供 DeepSeek 地址 `https://api.deepseek.com/v1` 和官方模型 ID `deepseek-flash` 示例；在 `.env` 配置 `LLM_BASE_URL`、`LLM_MODEL`、`LLM_API_KEY`（真实密钥只保存在本地或部署密钥管理器，勿提交）。密钥仅服务端读取。口语 Chat 使用 `/v1/chat/completions` SSE；语音识别使用 `/v1/tools/asr`（WAV/Ogg Opus、≤120 秒、≤8 MiB）；AI 朗读使用 `/v1/tools/tts`。未配置时口语评分返回“AI 口语服务尚未配置，请联系管理员”，写作评分返回“AI 写作评分服务尚未配置，请联系管理员”。

AI 口语录音需学习者主动开始并在发送前看到 DeepSeek 处理告知；浏览器端把临时录音转换为 16-bit PCM WAV，服务端只在请求生命周期内处理，录音不入库、不写文件/日志。识别文本先放入输入框，不会自动提交；用户确认点击发送后才进入会话历史。TTS 默认朗读已展示的英文 AI 回应，可在页面停止或关闭；故障时文字聊天不受影响。

在受控后端环境检查配置状态（仅报告是否可用和模型别名，不显示密钥）：

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m app.diagnostics.speaking_ai
```

需要连通性诊断时可显式添加 `--connectivity`，该命令会向 DeepSeek 发送最大 16 token 的合成短句，并只输出成功/脱敏错误类别与耗时，不输出响应文本或供应商原始错误：

```powershell
.\.venv\Scripts\python.exe -m app.diagnostics.speaking_ai --connectivity
Set-Location ..
```

结束会话后可调用 `POST /api/speaking/sessions/{sessionNo}/score` 流式生成文字形成性评分；评分记录追加到 SpeakingFeedback 并可在历史详情回看。评分四项各 0–5、总分 /20，不评价发音、不映射雅思或四六级官方成绩。

写作练习提交后，在 `/practice/writing` 点击“生成 AI 评分”；`POST /api/practice/attempts/{attemptNo}/ai-score` 返回 SSE，成功结果追加到 WritingAiScoreRecord（`WRF` 编号），`GET /api/practice/attempts/{attemptNo}/ai-scores` 读取本人评分历史。四维内容完成/词汇表达/语法准确/结构连贯各 0–5 等权；服务端按题目满分同比例换算并四舍五入至一位小数。该分数仅为练习反馈，不计入前后测或学习进展；失败不生成分数且作文保留。真实模型验收仅使用自编无个人信息测试作文。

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

排行榜与自律接口：`GET /api/engagement` 查看自己的连续天数，`POST /api/engagement/check-in` 以分钟打卡（同一天幂等），`GET /api/engagement/leaderboard?limit=20` 查看累计学习排行。首页右下角摘要复用上述读取接口，完整榜单入口位于 `/leaderboard`。完成计划活动会自动记录当天学习；当前连续天数要求今天已有记录。

## 主题偏好

登录后可在主导航（首页需先打开菜单）切换浅色/夜间模式。默认为浅色；选择保存在当前浏览器 `localStorage` 的 `linguahub:theme`，页面跳转和刷新后继续生效。该偏好不上传后端，也不随账号跨设备同步。登录、注册和找回密码页会读取已保存的主题。

Playwright 端口可通过 `E2E_WEB_PORT`、`E2E_API_PORT` 覆盖默认 5174/8001，例如 PowerShell `$env:E2E_WEB_PORT='5175'; $env:E2E_API_PORT='8002'; npm run e2e`；适用于默认端口已被本地服务占用时。

## 5. 关键目录

```text
backend/app/       后端路由、模型、服务和种子数据
backend/migrations 数据库迁移
backend/tests/     后端单元与集成测试
web/src/           前端页面、组件和 API 适配器
web/e2e/           Playwright 端到端测试
pmdocs/EL/         项目需求、任务和验收文档
```
