# AI 写作练习评分开发任务（3-task 增补草案）

> 状态：用户已确认并执行完成（2026-12-20）；真实模型验收仅用自编无个人信息作文。
> 上游：已确认 `1-req-ai-writing-EL.md`、`1.1-onto-ai-writing-EL.md`、`1.2-menupages-ai-writing-EL.md`、`2-prd-ai-writing-EL.md`。
> 页面：既有 `/practice/writing`；实体：ExerciseQuestion、PracticeAttempt、WritingAiScoreRecord。
> 日期：2026-12-20

## TASK-EL-014：写作练习 AI 形成性评分

### 目标与依赖

- 实现 REQ-EL-AI-WR-001–009：对写作主观练习作文评分，四项各 0–5 等权，服务端按题目满分同比例换算到一位小数；追加保存有效评分，并以 SSE 展示中文反馈/失败状态。
- 依赖：前置需求、本体、页面清单和 PRD 已确认；现有服务端 LLM 配置及认证/学习者所有权机制可复用。
- 安全范围：密钥只从后端配置读取；自动测试用本地可控 HTTP 服务验证模型协议，数据库必须用真实 PostgreSQL。用户已授权真实模型验收，仅使用自编无个人信息测试作文，不发送用户真实作文。

### TASK-EL-014A：评分领域模型、服务与 API

- **目标**：实现输入题目/作答/归属校验、版本化提示词、模型结构解析、四维 0–5 校验、服务端总分换算、SSE progress/complete/error 事件、有效评分持久化和评分失败分类。
- **范围**：新增 `WritingAiScoreRecord` 及 Alembic 迁移，包含 `WRF-{year}-{4-digit-sequence}` 唯一编号；关联 PracticeAttempt/ExerciseQuestion/Learner；成功评分追加记录并按时间+稳定序号取最新；不改 TestAttempt/SkillScore 汇总逻辑。
- **验收**：不允许非 writing/非 subjective/非本人作答评分；结构非法和越界数据不落库；评分总分等于 `round(max_score * sum(four_dimensions)/20, 1)` 且在 `[0, max_score]`；失败保留原作文；服务端不泄漏密钥、完整作答正文或 prompt。
- **优先级/依赖**：P1；依赖 DB model 与 API 契约确认，先于 UI 联调。

#### 测试要求

- **单元测试（核心约 70%）**：分数换算（0、满分、非整数满分）、维度 0/5 边界、负数/大于 5/非整数/NaN/缺字段/额外字段、短/空作文拒绝分类、题目类型校验、所有权检查、追加/最新排序、SSE 分块与错误归一、提示注入作为不可信文本处理、配置缺失/超时/供应商 4xx 不伪造分。测试 HTTP 供应商适配时可用可控本地服务；不 mock DB。
- **集成测试（核心约 20%，真实 PostgreSQL）**：运行 migration upgrade/downgrade；创建真实写作题/作答/学习者并验证有效评分与 WRF 唯一编号、外键、追加两条后最新读取、其他学习者越权拒绝、失败/无效输出不写有效记录、题目类型不匹配拒绝、TestAttempt/SkillScore/进展聚合数据保持不变。真实 PostgreSQL，不使用 mock DB。
- **端到端/手工验证（约 10%）**：API 端到端验证 SSE complete/error 事件及响应 JSON 契约；用专用可控本地测试服务验证延迟/断流/错误；真实供应商评分调用需单独取得用户授权并只使用用户选定的测试作文，不把真实调用当作默认测试。

### TASK-EL-014B：写作练习评分界面

- **目标**：在既有 `/practice/writing` 页面增加“AI 评分/重新评分”、中文加载/失败可恢复提示、四维评分反馈、总分及非官方边界声明；评分请求使用 SSE 并按批次更新，避免每 token 整页重渲染。
- **涉及页面/类**：`/practice/writing`；PracticeAttempt、ExerciseQuestion、WritingAiScoreRecord。
- **验收**：作文提交后保留内容；请求期间防重复误点并展示 loading；成功显示中文四维依据和建议、题目满分及换算分，默认展示最新记录且可查看过往记录；评分前明确说明作文会发送至 AI 服务并提示勿填敏感信息；失败显示中文提示并可重试；评分不出现在前后测结果/学习进展里；桌面与窄屏可用、键盘操作和屏幕阅读器状态可感知。
- **优先级/依赖**：P1；依赖 TASK-EL-014A API/SSE 契约。

#### 测试要求

- **单元测试**：SSE 事件 parser 覆盖跨 chunk、complete、error、断流；验证中文维度标签/分数映射、loading/error/retry/最新历史状态、重复提交禁用、原作文保留；无 `skip`/`only`。
- **集成测试**：前端 API 适配器连接真实本地后端，验证创建作答、SSE 评分、重评历史读取及权限/错误提示；不得仅用静态页面 mock 代替联调。前端无 DB 职责，后端 DB 由 014A PostgreSQL 集成测试保障。
- **端到端/手工验证**：Playwright 启动隔离前后端端口与专用 E2E PostgreSQL 数据库，实测 `/practice/writing` 选择题目、输入/提交作文、流式评分、重评分并读历史、错误重试、刷新回看、窄屏与键盘可用性；留截图到 `web/e2e/screenshots/`。断言分数总在题目量尺内，且前后测页面未被改变。

### TASK-EL-014C：文档、变更闭环与全面复核

- **目标**：按已确认范围生成变更单 `CHG-YYYYMMDD-序号`，同步主文档追加标记、`pmdocs/CHANGELOG.md`、`run.md`、5-scenario、4-checklist 及 ADR（如 LLM/存储/调用边界发生技术决策）。
- **测试/验证**：运行后端 unit + PostgreSQL integration + migration upgrade/downgrade；前端 Vitest + typecheck + build；隔离环境 Playwright；扫描 API key/作文正文泄漏；校验需求、类和页面覆盖无缺口。
- **验收**：文档路径、实际接口、错误文案、测试数据库及真实配置前提与代码一致；任何未完成真实供应商验证明确标记受限，不宣称已验证模型评分质量。生产部署、向真实用户公开和真实供应商调用不包含在授权内。

## 任务总验收（DoD）

- [x] TASK-EL-014A/014B/014C 全部完成并有可复核证据。
- [x] 四维量表、总分换算、错误处理和所有权边界符合已确认 PRD/本体。
- [x] unit、真实 PostgreSQL integration、前端集成、Chromium E2E、lint/typecheck/build 全绿；禁止 skipped/only。
- [x] 浏览器实测通过并保存截图；`5-scenario` 和 `4-checklist` 覆盖路由、API、状态、数据和 mutations。
- [x] CHANGELOG/run.md/变更单同步；不包含真实密钥、外泄作文或未经授权的生产/外部副作用。

## 确认门禁

用户确认：按上述任务范围与测试方案执行；需要一次真实模型评分验收。真实调用使用自编无个人信息测试作文，自动化测试仍使用本地可控服务，不触发真实供应商调用。

## TASK-EL-014 执行记录（2026-12-20）

- **实现**：新增 `WritingAiScoreRecord`/Alembic `f83a1c4e`、`WRF` 编号、评分服务 schema/prompt/量尺计算、SSE 评分 API 和评分历史 API；写作页可评分、重评、回看历史及失败重试，口语页保持原流程。
- **后端证据**：Ruff 通过；后端全量 pytest 通过；写作评分 unit/integration 均绿，集成使用真实 PostgreSQL；迁移 upgrade/downgrade SQL 生成通过。
- **前端证据**：Vitest 51 项通过；typecheck/build 通过；Playwright 21 项 Chromium E2E 通过，写作路径截图 `web/e2e/screenshots/20-writing-ai-score.png`。
- **真实模型验收**：仅发送自编无个人信息作文；真实模型 JSON 结构校验成功，四维结果合法，总分处于 10 分量尺范围；结果未持久化，未发送用户真实作文，未输出密钥。
- **边界**：前后测/学习进展不变；未部署生产，未面向真实用户开放。
