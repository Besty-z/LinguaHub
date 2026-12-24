# AI 助手通用聊天五轮检查（CHG-20261223-002）

自动确认：用户已授权自动执行全过程。清单状态随回归运行更新；功能范围见本目录 `0-clarify-ai-assistant-EL.md`。

## A. 需求、文档与任务一致性

- [x] 页面标题、首页入口与导航均统一称“AI 助手”，且入口直达聊天页。
- [x] 页面取消考试/难度/模式先决字段；新聊天采用 `agent` 且传递上下文。真实模型语义效果另见限制。
- [x] 头像与欢迎身份一致；桌面、窄屏、夜间样式有浏览器证据。
- [x] 本体、页面清单、PRD、任务、场景、run/ADR/CHANGELOG 对代码行为一致。

## B. 架构、数据模型、API 与权限边界

- [x] 无新增数据库实体/迁移；agent mode 落入已有字段且旧 mode 可读。
- [x] agent 不参与旧短语缓存，记录 prompt version；重试不重复生成空内容。
- [x] sessions 与 turns 继续以 Learner 所有权、速率限制和长度限制为边界。
- [x] 用户消息作为 user 角色传递；system prompt 明确不宣称读取计划、词库或 app 数据。不以提示词替代真正的权限控制。
- [x] ASR/TTS 与旧 summary/score 路由兼容；不存在新外部动作权限。

## C. 质量、安全、性能与错误处理

- [x] 用户可见 UI 与状态中文化；保存和展示沿用围栏清理与安全 Markdown 组件。
- [x] SSE 保留 50ms 批量刷新；失败保留草稿且允许重试。未新增独立整页重渲染机制。
- [x] 录音仅在用户主动操作和告知后请求；识别先回填，不自动提交。
- [x] TTS 新浏览器默认不自动播放；已有用户显式开启偏好仍可恢复，音频错误不阻断文本聊天。
- [x] 无依赖新增；连续 2 轮消息可正常显示。

## D. 测试有效性、端到端、UI 与可访问性

- [x] 后端 unit 覆盖 agent prompt / response validation / translation cache 隔离。
- [x] PostgreSQL integration 覆盖默认旧模式、通用 agent session 和 history ownership。
- [x] Chromium 点击覆盖首页入口、快捷草稿、连续发送、重新生成、新对话、历史回看、ASR 确认/拒权。
- [x] 1440×900 与 375×812、浅色与夜间四组合检查；输入框/按钮具备可访问名称且无溢出。
- [x] 等待状态和中文错误可见；头像为装饰 SVG，消息身份由文本给出；IME 选词回车不提交。

## E. 部署、配置、回滚和最终回归

- [x] `run.md` 解释通用助手与 LLM/ASR/TTS 配置，不泄露密钥。
- [x] 本变更不要求迁移；回滚前后端发布版本即可，保留旧对话及新 agent 记录，勿删除记录或执行 seed reset。
- [x] 前端 test/typecheck/build、后端 ruff/pytest、专项与全站 E2E 运行结果留证。
- [x] 浏览器截图保存；未更改生产数据或部署生产环境。
- [ ] 全站 E2E 全绿、真实供应商在线语义验收、生产部署/健康日志验收：当前未关闭，原因见记录。

## 五轮审查记录

### 第 1 轮：需求、文档、任务一致性

核对 `HomePage.ARC_CHIPS`、`Layout.LEARNING_NAV`、`SpeakingAI`、`SpeakingAIHistory`、`MyPage` 名称与入口；补齐专项 0→1→1.1→1.2→2→3→4→5 和主链追加索引、run、ADR、CHANGELOG。新模式 UI 取消先决考试/难度/回答模式，旧 API 的默认 `concise` 为小程序兼容保留，网页显式发送 `agent`。修复个人页 Filter 类型仍为旧名称导致 TypeScript 失败。

### 第 2 轮：架构、数据模型、状态与权限

核对 `schemas.SpeakingMessageIn` 新增 agent、`SpeakingTurn.response_mode` 为既有 String(16)，无迁移；`response_modes.translation_key` 对 agent 返回 None；`routers/speaking` 保持 `_owned_session`、限流和有界上下文。历史 GET 与旧反馈读取保持原语义；新对话只清本地状态不删除 DB。173 项后端 pytest（含真实 PostgreSQL）通过。

### 第 3 轮：质量、安全、性能和错误恢复

检查 SSE 50ms 现有批量刷新、Markdown 清理、草稿回填、语音生命周期。补回“重新生成”；离开页面 abort 浏览器识别，新增对话在语音活动时禁用，避免旧转写污染新草稿；中文输入法 composing 时回车不发送。移除“默认自动朗读”的新用户初始行为，已开启偏好保持。`ruff check app tests` 通过；前端单测 73 通过，包含真实组件交互与失败重试，build/typecheck 通过。

### 第 4 轮：测试、场景、浏览器与可访问性

专项 `npx playwright test e2e/speaking-ai.spec.ts` 5/5 通过：入口直达/连续两轮/重新生成/新对话；四种尺寸主题；旧历史；拒麦；转写预览确认。首次失败是测试桩 URL glob 未涵盖子路径，改为 `**/api/speaking/**` 后通过，未伪造真实 API 成功。截图发现旧滚动位置影响标题可见，页面 mount 滚回顶部并加标题在导航下方断言；最终专项重新通过。

四组合截图 `38-ai-assistant-welcome-{1440|375}-{light|dark}.png`；消息/夜间/转写截图 35–37。实际为隔离 Chromium 浏览器点击；用户内嵌浏览器仍连接拒绝，未宣称其页面已成功加载。

### 第 5 轮：部署、配置、回滚与最终回归

运行 `npm run e2e`（补充第五个专项用例之前）得到 22/29 通过、7 失败；随后新增专项覆盖，最终专项 5/5。失败为首页卡片移动宽度断言、登录后首页 session-role/退出控件断言、开发登录错误文案和首页主题菜单交互；此前 `4-checklist-mini-EL.md` 和 `run.md` 也记载全站 7 个未通过。相关非助手模块未在本变更内改造，不能宣称全站全绿。

本轮没有真实供应商完整语义/真麦 ASR/TTS 验收，也无生产环境授权和发布；不关闭该门禁。没有新增 migration，不需要对用户开发库重置或回滚数据库。既有 screenshot/test-results 由全量测试产生的无关变化已恢复，仅保留本专项新增截图。回滚只切换前端/后端版本，保留 append-only 记录；生产须按 run 完成密钥配置、备份、健康检查、日志扫描后再验收。

## CHG-20261223-003 历史标题与搜索回归

专项闭环清单与五轮证据见 [`4-checklist-ai-history-EL.md`](4-checklist-ai-history-EL.md)：标题/预览使用既有消息派生，搜索本人所有消息和话题、显示命中片段并支持分页；后端174、前端73、AI助手 E2E 5/5 通过。
