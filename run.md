# EnglishLearn 运行说明

项目由 FastAPI 后端、React/Vite 前端和 PostgreSQL 数据库组成。以下命令均以仓库根目录为起点。

## 1. 首次准备

要求：Docker 或本机 PostgreSQL、Python 3.12、Node.js 20+。

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Compose 强制要求此变量。模板若未设置，则补入仅供本机开发的默认值。
if (-not (Select-String -Path .env -Pattern '^POSTGRES_PASSWORD=.+$' -Quiet)) {
    Add-Content -Path .env -Value "`nPOSTGRES_PASSWORD=englishlearn"
}
# Compose 插值不会可靠地从 --env-file 取得此必填值，显式导入当前 PowerShell 进程。
$env:POSTGRES_PASSWORD = (Get-Content .env | Where-Object { $_ -match '^POSTGRES_PASSWORD=(.+)$' } | Select-Object -First 1) -replace '^POSTGRES_PASSWORD=', ''
docker compose --env-file .env -f backend/docker-compose.yml up -d --wait db test-db
if ($LASTEXITCODE -ne 0) { throw '数据库容器启动失败；请检查 Docker Desktop 和端口 55432/55433。' }
```

`.env` 已存在时不会覆盖。首次复制模板后，命令会补齐本机开发数据库密码 `englishlearn`；该值必须与下方默认 `DATABASE_URL`/`TEST_DATABASE_URL` 中的连接密码一致。Compose 命令显式指定根目录 `.env` 并将必填密码导入当前 PowerShell 进程；`--wait` 会等 PostgreSQL 健康检查通过再返回。若已手动设置不同密码，请确保两个数据库 URL 中的密码同步一致。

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
if (-not (Test-Path .env)) { throw '找不到仓库根目录 .env；请先完成“首次准备”。' }
if (-not (Select-String -Path .env -Pattern '^POSTGRES_PASSWORD=.+$' -Quiet)) {
    Add-Content -Path .env -Value "`nPOSTGRES_PASSWORD=englishlearn"
}
$env:POSTGRES_PASSWORD = (Get-Content .env | Where-Object { $_ -match '^POSTGRES_PASSWORD=(.+)$' } | Select-Object -First 1) -replace '^POSTGRES_PASSWORD=', ''
docker compose --env-file .env -f backend/docker-compose.yml up -d --wait db test-db
if ($LASTEXITCODE -ne 0) { throw '数据库容器启动失败；请检查 Docker Desktop 和端口 55432/55433。' }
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

AI 助手和写作练习评分都使用后端 LLM 配置。根目录 `.env.example` 提供 DeepSeek 地址 `https://api.deepseek.com/v1` 和官方模型 ID `deepseek-flash` 示例；在 `.env` 配置 `LLM_BASE_URL`、`LLM_MODEL`、`LLM_API_KEY`（真实密钥只保存在本地或部署密钥管理器，勿提交）。密钥仅服务端读取。AI 助手 Chat 使用 `/v1/chat/completions` SSE；语音识别使用 `/v1/tools/asr`（WAV/Ogg Opus、≤120 秒、≤8 MiB）；AI 朗读使用 `/v1/tools/tts`。未配置时通用对话返回“AI 助手尚未配置，请联系管理员”，旧口语评分返回“AI 口语服务尚未配置，请联系管理员”，写作评分返回“AI 写作评分服务尚未配置，请联系管理员”。

AI 助手语音输入需学习者主动开始并在发送前看到 DeepSeek 处理告知；浏览器端把临时录音转换为 16-bit PCM WAV，服务端只在请求生命周期内处理，录音不入库、不写文件/日志。识别文本先放入输入框，不会自动提交；用户确认点击发送后才进入会话历史。自动朗读默认关闭；用户可主动开启或停止，故障时文字聊天不受影响。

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

### AI 助手通用聊天（CHG-20261223-002）

首页与导航的“AI 助手”入口直接到 `/practice/speaking/ai`。新会话默认 agent 模式，结合上下文回答；学习者可直接要求聊天、翻译或解释，不需要选择四六级/雅思、场景、难度和回答模式。新对话使用中性兼容会话字段，无数据库迁移；旧会话与旧 `concise`/`learning` 数据保留可读。

页面采用与首页暖纸色/草木绿一致的聊天气泡、易用输入栏和原创叶芽小树精灵头像；支持 Shift+Enter 换行、Enter 发送、“新对话”、历史、主动语音转写确认与可选朗读。模型以 SSE 流式回复；失败时保留用户草稿并显示中文恢复提示。

旧数据的简洁翻译 exact-cache 规则仍由 `/api/speaking/sessions/{sessionNo}/turns` 兼容；agent 请求不进入旧缓存。新模式与完整 prompt 版本记录为 `english-agent-v2`。该变更不新增 migration。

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

## 微信小程序（CHG-20261221-003）

### AI 助手聊天记录搜索（CHG-20261223-003）

在 `/practice/speaking/ai/history` 按关键词搜索本人全部聊天标题、话题及消息正文。列表按时间倒序每批加载30项，点“加载更多聊天记录”继续；URL 的 `q` 保留搜索，详情返回时沿用。标题和正文预览由已有消息派生，不调用模型、不保存摘要字段。搜索接口 `GET /api/speaking/sessions?q=关键词&limit=30&offset=0` 先做本人归属约束，随后过滤与分页；`q` 最多100字符、分页最大100项。无需迁移。

原生源码 `mini/src`，生成目录 `mini/dist`，保留现有网页与同一FastAPI/PostgreSQL。不使用web-view。自动确认：用户已授权自动执行全过程；完整验收状态见 `pmdocs/EL/4-checklist-mini-EL.md`。

小程序「错题复习」与「学习资料」均分「线上 / 线下」两段：线下错题与线下资料只对本人可见，支持拍照、相册、文件夹三种来源上传，附件可为 JPG/PNG/WEBP 或 PDF（≤10MB）；图片用 `wx.previewImage` 预览，PDF 用 `wx.openDocument` 打开（CHG-20261230-003）。首页「每日打卡」卡片为放大主视觉，右侧动态精灵素材位于 `mini/src/assets/cammy-spirit.jpg`；构建脚本会把 `src` 下的 jpg/jpeg/png/svg 一并拷到 `mini/dist`（CHG-20261230-004）。

```powershell
Set-Location mini
npm ci --registry=https://registry.npmmirror.com
$env:MINI_API_BASE = 'http://127.0.0.1:8000'
# MINI_APP_ID 可临时覆盖本机配置；AppSecret不要放到客户端。
npm run typecheck
npm test
npm run build
```

微信开发者工具导入 **mini/dist**（不是mini根目录），其中project.config.json由构建生成。开发构建优先读取 `MINI_APP_ID` 环境变量，其次读取被Git忽略的 `mini/project.local.config.json`，最后才使用touristappid。本机已配置用户提供的测试AppID `wx3706de0b1ddb9972`。首次运行需确认“信任并运行”。开发构建在 `project.config.json` 与 `project.private.config.json` 同步关闭 `urlCheck`，仅供本地模拟器访问本机 HTTP API；正式构建两份配置都强制开启 `urlCheck: true`，且仍要求合法 HTTPS 域名。工具登录、测试号创建、CLI安全端口设置由用户决定，不会自动修改这些设置。无需为运行脚本开启CLI端口。

后端按原运行章节启动并先执行alembic upgrade head；当前默认开发库55432未运行，必须先准备可用开发库或显式设置DATABASE_URL，不能连接测试用例正在销毁重建的数据库。本轮未重置用户开发库。微信登录在服务端安全配置 `WECHAT_APP_ID` / `WECHAT_APP_SECRET`，缺失时邮箱仍可用、微信接口503；AppSecret不得发聊天或进入小程序包。必须先邮箱登录，再在“我的”显式绑定；未绑定微信返回409，不创建重复Learner。

开发/测试全新种子提供学生一键填充 `mini@demo.local` / `mini-demo-1234`，对应林小满（LRN-2026-0001）。既有库不会因此自动改密码，优先用注册创建验收账号；只有明确可丢弃的新库才按首次准备节初始化种子，**不得对既有库直接执行--reset**。生产种子不启用此演示凭据，生产客户端移除demo数据。

```powershell
# 在mini目录；替换为自己的备案HTTPS API源和有效AppID
$env:MINI_API_BASE = 'https://api.example.com'
$env:MINI_APP_ID = 'wx0123456789abcdef'
npm run build:production
# 安装了微信工具时可做原生语法检查（不是UI验收）
.\scripts\native-check.ps1
```

示例域名/AppID仅占位，不可直接上线。正式构建必须HTTPS且非localhost；真机不能访问电脑127.0.0.1。服务端启用生产认证和强AUTH_SECRET，HTTPS反代必须支持SSE及时flush及足够超时；配置微信request/downloadFile合法域名、TLS、隐私保护指引及录音用途声明。开发者工具报告`app.json`不接受`permission.scope.record`，该字段已移除；用户确认录音处理说明后，小程序再调用微信`wx.authorize(scope.record)`，拒绝时不启动录音。确认的转写文本后才发送；ASR/TTS依赖现有模型服务可用性与微信真机格式兼容。

验证命令：mini的typecheck/test/build；backend的 `.\.venv\Scripts\ruff.exe check app tests` 与 `.\.venv\Scripts\python.exe -m pytest`；web原typecheck/test/build/e2e。原生语法脚本输出到系统临时目录，不混入上传包。2026-12-30：小程序24项测试通过、15页构建通过；开启开发者工具服务端口后，用 `miniprogram-automator-next` 逐页实测14页并截图，控制台零报错（官方 `miniprogram-automator` 0.13 与当前工具协议不兼容，需用该替代包）。后端全量通过；网页单测58通过，全站E2E 21通过/7失败，详情见专项检查文档。真机与生产健康检查仍未验收。

迁移/回滚：新增c53f9a20纯微信身份关联表；迁移往返已在独立测试库验证。生产执行前先备份并验证恢复。后续d64a8b31依赖该迁移，**不得直接降级到b42e7d19**，应协调后续迁移和数据影响；优先回退客户端/关闭微信入口，保留共享学习数据。删除身份表会丢绑定，不得未经授权操作。未执行生产迁移、上传、审核或发布。

有效测试AppID已由用户提供并配置在本机忽略文件中。开发构建关闭 `urlCheck` 后模拟器可访问本机 `http://127.0.0.1:8000`，2026-12-30 已逐页实测14页通过；真机仍需合法 HTTPS API 域名、`request/downloadFile` 合法域名、麦克风与 PCM/ASR/TTS 实测，并按 `5-scenario-mini-EL.md` 完成覆盖审计后才能关闭交付门禁。
## CHG-20261221-002：词境小岛运行与回滚

自动确认：用户已授权自动执行全过程。按本文既有方式准备 PostgreSQL、后端与网页，先在 backend 执行 `.\.venv\Scripts\alembic.exe upgrade head`；登录后从首页进入“情境闯关”或访问 `/journey`。小程序按前节构建，首页进入情境闯关；共享同一账号与API。无新增外部服务或密钥。默认开发库不可用时先准备数据库，不重置既有数据。

专项验证：backend 执行 `.\.venv\Scripts\python.exe -m pytest tests/unit/test_journey.py tests/integration/test_journey_api.py tests/integration/test_migration.py`；web 执行 `npx vitest run src/pages/Journey.test.tsx`、`npx playwright test e2e/journey.spec.ts`；mini 执行 `npm run typecheck`、`npm test`、`.\scripts\native-check.ps1`。正式次日复习需要服务端完成时间满24h且不超过48h；仅E2E专库可运行 diagnostics/journey_e2e.py 夹具，不能据此声称真实用户记忆实验完成。

迁移 d64a8b31 新增 journey_runs，依赖 c53f9a20。测试库已验证降级至 c53f9a20 再升级和完整迁移往返。生产优先回退入口/客户端，保留学习数据；如需删表回滚，先备份并验证恢复，获取明确授权后才执行降级（会丢失本模块学习记录）。未执行生产部署、生产日志检查或生产恢复演练。

最终验证：后端163项、网页58项、小程序22项通过；新增浏览器3项通过，全站21通过/7失败（既有登录定位/提示、主题定位、首页窄屏浮层）。小程序已由用户提供AppID并在本机运行；微信模拟器API域名白名单和真机仍待验，详见 pmdocs/EL/4-checklist-journey-EL.md 及 4-checklist-mini-EL.md。


情境闯关的 AI 旅伴（CHG-20261223-001）是网页和小程序内置的脚本化展示角色，不需要 LLM_API_KEY、图片服务或新增 API。验收时点击目录中的“AI旅伴”选择器切换小狐/知知/豆芽，再进入关卡点击“听听提示”；角色只提供阶段性方法提示，不改变服务端判分。浏览器截图可保存到 web/e2e/screenshots/；小程序真机验收仍需要合法 AppID、HTTPS 和微信开发者工具。

## 数据安全加固（2026-12-23）
- 生产环境必须设置 AUTH_SECRET（至少 32 字符）和 POSTGRES_PASSWORD。
- PostgreSQL compose 端口仅绑定 127.0.0.1；生产应进一步移除 ports。
- 生产反向代理必须使用 HTTPS；API 已返回 HSTS 和基础安全响应头。
