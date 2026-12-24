# AI 助手通用聊天端到端场景（CHG-20261223-002）

自动确认：用户已授权自动执行全过程。本专项覆盖改动页面和关联 API；全站基础回归仍使用既有 `5-scenario-EL.md` 及其他专项脚本。

## 0. 测试准备

- 运行方式：根目录 `run.md`；网页 `npm run dev`，后端 `uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload`。
- 登录：开发库学生账号，或隔离 Playwright 环境的登录 fixture；E2E 以请求桩验证响应，不调用真实模型。
- API：鉴权需当前 Learner token。`GET /api/health` 状态 200；使用独立 E2E 数据库时由 Playwright 初始化重置。
- 本变更无新增数据库种子、迁移、用户实体或外部服务；会话号由 `POST /api/speaking/sessions` 实际响应返回，禁止把固定测试桩号当作真实生产记录。

## 场景 1：入口直达、自然对话和上下文

1. 【网页/首页】【操作】点击首页 AI 助手入口。【接口/数据】路由 `/practice/speaking/ai`。【断言】进入标题“AI 助手”的聊天页，未先展示考试方向、难度、场景或回答模式选择。
2. 【网页/AI 助手】【操作】输入“我们用英语聊聊周末计划吧”并发送。【接口/数据】首次请求 `POST /api/speaking/sessions`，请求用通用兼容值 `scenario_code=free, exam_track=null, difficulty=intermediate`；响应状态 200，读取其实际 `session_no`。【断言】会话建立成功。
3. 【网页/AI 助手】【操作】发送随后的自然追问或补充。【接口/数据】`POST /api/speaking/sessions/{sessionNo}/turns`，JSON `response_mode=agent`，SSE 状态 200，含 delta 与 complete 事件；服务端从本人的当前会话构造上下文。【断言】回复自然衔接此前消息；服务端失败时错误 SSE 可读且已输入内容保留。

## 场景 2：翻译/讲解由当次意图决定

1. 【网页/AI 助手】【操作】直接询问一个语法或词汇问题，再要求翻译一句话。【接口/数据】同上 turns API，每轮 `response_mode=agent`。【断言】不强制评分报告格式；答案按问题语种和意图返回，可继续追问。
2. 【后端/API】【操作】测试空白输入、超长输入和模型未配置。【接口/数据】`POST /api/speaking/sessions/{sessionNo}/turns`。【断言】空白及超出 schema 长度为 422；未配置为 503 `AI 助手尚未配置，请联系管理员`；失败请求不保存空 assistant 回复。

## 场景 3：新对话及本人历史

1. 【网页/AI 助手】【操作】结束当前话题后点“新对话”。【接口/数据】本地重置界面状态；下一条消息才创建新的 session。【断言】旧会话不被覆盖，欢迎区出现。
2. 【网页/聊天记录】【操作】点击聊天记录并打开一条实际 API 返回的本人会话。【接口/数据】`GET /api/speaking/sessions` 200；`GET /api/speaking/sessions/{sessionNo}` 200。【断言】显示“AI 助手对话”，可以读取旧轮次和旧反馈；新列表不展示历史考试/难度标签。不存在或非本人 session 返回 404 `AI 助手聊天记录不存在`。

## 场景 4：录音转写确认

1. 【网页/AI 助手】【操作】用户主动开始录音并结束。【接口/数据】`POST /api/speaking/transcribe` 上传 16-bit PCM WAV；成功 200 `{text}`，服务端仅请求期处理音频。【断言】识别文本写入 textarea，尚未创建 session 或提交 turns。
2. 【网页/AI 助手】【操作】检查或修改识别文本后再点发送。【接口/数据】随后才调用 sessions POST 与 turns POST。【断言】会话中的 learner 文本与用户确认后的输入一致。拒绝麦克风、无效格式 415、超过限制 413 显示中文提示并保留文字输入途径。

## 场景 5：桌面、移动、主题与形象

1. 【网页/AI 助手】【操作】1440×900 初次访问，浏览欢迎卡、快捷问题、头像、聊天区和输入区。【接口/数据】无预取模型调用。【断言】欢迎区和 AI 消息使用同一叶芽小树精灵 SVG；点击快捷问题只填草稿，不自动发送。
2. 【网页/AI 助手】【操作】375×812 打开对话并切换夜间模式。【接口/数据】本地 `linguahub:theme` 偏好。【断言】聊天气泡与文字有足够对比，无横向溢出；输入区域可触达，点击/Enter 可发送、Shift+Enter 换行。

## 覆盖审计与留证

- 本变更涉及路由：`/practice/speaking/ai`、`/practice/speaking/ai/history`、`/practice/speaking/ai/history/:sessionNo`；E2E 分别覆盖入口、聊天、历史列表/详情。
- 关联 API：sessions POST/GET/detail GET，turns POST SSE，transcribe POST，tts POST。转写/生成/失败恢复由专项 Chromium E2E 覆盖；summary/score API 保留旧会话兼容，由现有集成测试覆盖，主聊天页不展示考试评分动作。
- 数据集：`SpeakingSession`、`SpeakingTurn`、`SpeakingFeedback` 继续由现有所有权与 append 约束保护；新 agent 请求 cache_key 为空；无需数据库 migration。
- 状态族：session `in_progress|completed` 沿用；当前通用聊天不主动结束/评分，旧历史详情继续可读 completed summary/score。
- 前端 mutations：发送 SSE、新建对话、快捷提示填草稿、识别回填、主题切换；每个均在 `web/e2e/speaking-ai.spec.ts` 或主题 E2E 中断言。
- 截图：`web/e2e/screenshots/35-ai-assistant-chat.png`、`36-ai-assistant-mobile-dark.png`、`37-ai-assistant-transcript-confirm.png`。
- 四组合欢迎区截图：`web/e2e/screenshots/38-ai-assistant-welcome-{1440|375}-{light|dark}.png`。专项 5/5 Chromium 通过；全站 22/29 的历史回归限制见检查清单。

## CHG-20261223-003 聊天记录查找

1. 【网页/AI 助手聊天记录】【操作】查看有消息的旧会话，输入关键词如 hiking 并提交。【接口/数据】GET `/api/speaking/sessions?q=hiking&limit=30&offset=0`，200 数组只含本人会话，卡片含 `display_title/preview/match_excerpt`。【断言】标题取首条本人输入，预览可见双方记录内容，命中片段展示搜索位置。
2. 【网页/搜索结果】【操作】清空搜索、加载更多、打开匹配记录再返回。【接口/数据】分别省略 q、offset 30、详情 GET `/api/speaking/sessions/{sessionNo}`。【断言】空结果显示中文提示，分页追加而非覆盖，URL q 在详情与返回后保留；详情内容和既有摘要/评分能回看。别人会话返回 404，不出现在列表/搜索中。Chromium 专项 5/5。
