# EL 开发任务（3-task）

> 状态：自动确认：用户已授权自动执行全过程  
> 上游依据：已确认的 `1-req-EL.md`、`1.1-onto-EL.md`、`1.2-menupages-EL.md`、`2-prd-EL.md`  
> 版本：草案 v0.1  
> 日期：2026-12-19

## 1. 并行开发安排

项目暂无既有代码与技术栈。任务计划采用以下开发基线，支持网页优先并为后续手机应用保留 API 边界：

- 网页端：React + TypeScript + Vite。
- 后端：Python + FastAPI。
- 数据库：PostgreSQL；本地通过 Docker Compose 运行数据库。
- 测试：前端 Vitest/Testing Library；后端 pytest；浏览器端关键路径手工走查。
- Python 包安装遵守项目规则，使用阿里云 PyPI 镜像。

技术选择理由：项目第一阶段是网页学习工具，后续需要手机应用访问同一计划、资料、练习与成绩数据；REST API 可供网页及后续应用复用，Python 便于扩展后续学习测评能力。首次启动时通过 ADR 记录依赖版本与取舍。

### 依赖顺序

```text
TASK-EL-001：仓库骨架、运行说明、接口契约初版
                 ├── TASK-EL-002：后端与数据/API（并行）
                 └── TASK-EL-003：学习模块网页（并行）
TASK-EL-001：总览与计划网页 ───────┘
         三条分支按接口契约和页面路由集成
```

三人可在接口契约初版确定后并行开发。第 2 人维护 API/OpenAPI 契约；第 1、3 人可先用契约 fixture 开发页面，联调和最终集成测试连接真实后端及真实 PostgreSQL，不以 mock 数据库替代。

## 2. 任务清单

### TASK-EL-001：网页骨架、学习总览与计划流程

- **目标**：建立网页运行骨架和公共导航，完成学习总览及计划设置/查看流程。
- **负责人**：人员 1（网页端）。
- **优先级/阶段**：P0 / 基础与网页首屏。
- **映射需求**：REQ-EL-001、002、003；NFR-EL-001、002、005；PRD 1、3、4、6、7、8 节。
- **涉及本体类**：Learner、LearningPlan、PlanActivity、ExamTrack、ProficiencyLevel、Score。
- **涉及页面**：`/`、`/plans/new`、`/plans/:planNo`、`/plans/:planNo/edit`；页面清单 2 节对应项。
- **工作内容**：
  - 初始化 React/TypeScript/Vite 网页，建立路由、中文标签映射、公共布局和空状态/加载/错误组件。
  - 建立首页学习总览，突出当前考试方向、个人计划、今日安排、技能进展和待复习入口。
  - 实现 CET4/CET6/IELTS 选择及个人起点、目标分数、备考周期表单；量尺随考试类型切换。
  - 实现计划摘要和阶段活动展示，并按 TASK-EL-002 的 OpenAPI 契约读写。
  - 建立 `/run.md` 网页启动段；新增 ADR 记录本任务采用的技术栈、运行方式与依赖版本。
- **验收标准**：
  - 开发者按 `run.md` 可以在本机启动网页；提交 `.env.example`（若需要配置项）。
  - 学习者能选考试方向、填写个人参数、提交后看到对应计划，并能打开计划详情。
  - 首页突出个人计划和学习进度；所有可见状态、考试方向和技能名称均中文显示。
  - 桌面及窄屏网页布局可用；路由刷新和浏览器返回无错误。
- **依赖**：开始时确认前端与 API 字段契约；初期可使用契约 fixture，后续与 TASK-EL-002 联调。
- **测试/验证**：
  - **单元测试**：考试量尺表单校验、计划输入校验、中文标签映射和计划摘要展示。
  - **集成测试**：计划表单提交、API 错误提示和计划详情读取；联调环境连接真实后端/数据库。
  - **端到端/手工验证**：浏览器从首页进入创建计划、提交目标、查看计划详情、修改设置；验证桌面与窄屏显示并留截图记录。
- **文档任务**：更新根目录 `run.md`；新增/更新 `pmdocs/EL/adr/ADR-EL-001-tech-stack.md`；完成后更新任务勾选状态。

### TASK-EL-002：后端领域模型、数据库与 API

- **目标**：提供学习计划、资料目录、练习/词汇记录和测评所需的数据模型与 REST API。
- **负责人**：人员 2（后端与数据）。
- **优先级/阶段**：P0 / API 与持久化。
- **映射需求**：REQ-EL-001–007、010–020；NFR-EL-003–005；PRD 3–5、8、9 节。
- **涉及本体类**：Learner、LearningPlan、PlanActivity、Resource、ExerciseQuestion、PracticeAttempt、MistakeRecord、VocabularyEntry、LearnerVocabulary、AssessmentBlueprint、TestForm、TestAttempt、SkillScore、ExternalExamResult 及其关联类。
- **涉及页面**：为 `/`、计划页、练习页、词汇页、复习页、资料页、测评页和进展页提供 API；页面映射见 `1.2-menupages-EL.md`。
- **工作内容**：
  - 初始化 FastAPI 项目、PostgreSQL Compose 配置、迁移工具和 API/OpenAPI 契约。
  - 按 1.1 本体实现实体字段、业务编号和唯一索引；关联表按本体豁免编号。
  - 实现个人计划 CRUD、资料目录查询、练习提交/错题、生词收藏/复习、前后测提交/分项分数和统计 API。
  - 资料条目保存来源、考试/技能/水平标签和权限状态；第一版默认只提供经确认可用的索引/链接，托管内容须有授权记录。
  - 所有响应中提供稳定 code 与中文展示映射需要的数据；API 不直接把内部英文 code 作为面向用户的文案。
  - 记录迁移、回滚和 API 启动方式。
- **验收标准**：
  - PostgreSQL 迁移可从空库建库，回滚可恢复到迁移前状态。
  - API 覆盖计划、资源、练习/复习、测评和成绩汇总主要路径，遵循 1.1 公理和编号规则。
  - 用户个人数据查询/写入有所有权边界；未授权托管资料不会作为可复制内容返回。
  - A/B 表单遵循同一蓝图和不同题目集合；统计接口分别按 CET4、CET6、IELTS 量尺计算。
  - OpenAPI 契约与前端 TASK-EL-001、003 的字段一致。
- **依赖**：依据已确认的 1.1 本体与此任务接口契约；需要身份认证的访问规则须先明确，不以伪造认证为生产实现。
- **测试/验证**：
  - **单元测试**：业务编号生成/唯一性、量尺隔离、计划参数校验、A/B 蓝图约束、前后测变化计算、资料权限判定。
  - **集成测试**：使用真实 PostgreSQL（本地 Compose 或 testcontainers），验证迁移、CRUD、所有权、统计和事务边界；禁止 mock 数据库。
  - **端到端/手工验证**：按 API 文档走通计划创建、资源查找、错题/生词保存、前后测提交和汇总；验证 4xx/业务错误响应及迁移回滚。
- **文档任务**：维护 OpenAPI 契约；更新 ADR 中的后端/数据库取舍及 `/run.md` 服务端、迁移、回滚说明。

### TASK-EL-003：学习练习、资料与测评网页模块

- **目标**：实现学习者使用频率最高的技能练习、资料检索、词汇/错题复习和成绩查看页面。
- **负责人**：人员 3（学习模块与测评）。
- **优先级/阶段**：P0 / 学习闭环。
- **映射需求**：REQ-EL-004–020；NFR-EL-001、003、004；PRD 3、4、6、7、8、9 节。
- **涉及本体类**：Resource、ExerciseQuestion、PracticeAttempt、MistakeRecord、VocabularyEntry、LearnerVocabulary、AssessmentBlueprint、TestForm、TestAttempt、SkillScore、ExternalExamResult。
- **涉及页面**：`/practice/listening`、`/practice/reading`、`/practice/writing`、`/practice/speaking`、`/vocabulary/search`、`/vocabulary/review`、`/review/mistakes`、`/resources`、`/resources/:resourceNo`、`/assessments/:blueprintNo/:phase`、`/progress`、`/exam-results`。
- **工作内容**：
  - 建立技能练习、单词查询、学习资料、错题/生词复习、前后测和进展页面。
  - 实现六级听力逐句播放、切句/定位、原文查看、重听和问题句记录；素材必须来自已确认可用的数据。
  - 练习完成后展示客观题判分、正确答案/解析（可用时），并将错题保存到复习列表。
  - 词汇查询可收藏并进入生词复习；资料目录提供考试/技能/水平筛选、来源及使用条件。
  - 建立 A/B 前后测界面和分项成绩报告；口语/写作评分按已确认量表记录版本，评分方式未确认前提供清楚的评分接口边界，不伪称自动评分。
  - 从 TASK-EL-002 的 API 契约读写；使用公共中文标签和通用错误/加载/空状态。
- **验收标准**：
  - 学习者能完成听力逐句精听，保存问题句并再次回放。
  - 学习者能查词、收藏生词、回顾生词和错题。
  - 资料目录展示来源与适用标签；无授权内容不复制到本地内容库。
  - 前测/后测页面能按考试方向加载不同 A/B 卷，提交后显示分项分数变化；四六级与雅思不混算。
  - 关键入口可从首页及计划活动进入，页面状态和评分维度以中文显示。
- **依赖**：API 契约由 TASK-EL-002 先冻结；可先用契约 fixture 做 UI 开发，合并前须连接真实后端。音频、词典、题目和解析的可用数据由内容来源核验结果决定。
- **测试/验证**：
  - **单元测试**：逐句切换与定位、词汇/错题状态、评分分项计算、A/B 测试选择与分项报告格式。
  - **集成测试**：连接真实 API 与 PostgreSQL，验证练习提交、资料查询、收藏/复习状态、测评提交及结果回显。
  - **端到端/手工验证**：浏览器走查听力逐句播放/重听、查词收藏、错题复习、完成前测/后测和查看成绩反馈；留截图记录并核验小屏布局。
- **文档任务**：更新各学习模块的路由与场景备注；若实现新增页面，先同步 `1.2-menupages-EL.md`。

## 3. 共享协作约定

- 采用三个独立分支：`task-001-web-shell`、`task-002-api-data`、`task-003-learning-modules`；集成由三人共同评审。
- 首个协作产物是 OpenAPI 字段契约、路由清单和共享中文枚举表；契约变更需同步通知另外两人并更新文档。
- 共享页面组件由人员 1 维护；人员 3 在独立模块目录内开发，并复用公共组件，不修改计划首页文件。
- API/数据库由人员 2 维护；网页模块不得直接访问数据库。
- 每日集成前运行对应 lint/typecheck/test/build；集成后按关键流程浏览器实测。外部内容仅在来源/使用权限确认后导入。

## 4. 全局完成标准

- 三项任务完成并勾选；每项测试证据与验收结果记录在本文件。
- 前端语法检查、后端类型/静态检查、构建和适用测试通过；不得包含跳过或 only 测试。
- 浏览器实测网页核心路径并留截图：设定计划、进入练习、逐句精听、查词/复习、前后测与反馈。
- 更新根目录 `run.md`、本体/菜单清单、ADR 和 `pmdocs/CHANGELOG.md`。
- 资料来源和授权边界、主观评分模式、账号认证待确认项完成决策或明确移入后续版本。

## 5. 执行确认

- 本任务拆分和技术基线为草案，待用户确认后进入编码执行。
- 确认后，三条开发线按共享协作约定并行推进；验收记录逐项回填本文件。

### TASK-EL-003 执行记录（2026-12-19）

- **执行确认**：用户明确认领本任务，并确认「一并搭建最小后端」「自造示例数据 + 链接索引」「暂不接入 AI」。决策见 `pmdocs/changes/2026-12-19-001-EL-learning-module.md` 与 `adr/ADR-EL-002-learning-module.md`。
- **实现范围**：12 条学习模块路由全部落地；后端接口与本模块页面同仓实现，契约快照 `backend/openapi.json`（25 个路径）。学习总览、计划页与共享外壳未修改。
- **验收对照**：
  - 听力逐句精听：逐句播放、上一句/下一句、重听、原文显示/隐藏、问题句标记与持久化全部可用。
  - 查词/收藏/复习：单词查询支持中英文关键词，收藏幂等，生词状态可更新、可移出。
  - 错题：答错自动入库，详情显示标准答案与解析，重练答对后状态变为「已掌握」。
  - 资料：目录与详情均展示来源名称、链接、提供方式、权限状态与使用条件；站内仅保留自编示例，未复制外部原文。
  - 前后测：A/B 卷题目不重叠；六级前测 80/80、后测 20/80，分项变化 -30/-30/0；四级、雅思独立显示「未完成」，量尺不混算。
  - 口语/写作：提交后保存记录并标记「待评分」，结果页明确「系统当前不提供自动评分」。
- **测试证据**：
  - 后端 42 项通过：`pytest`（含真实 PostgreSQL 集成与 Alembic upgrade/downgrade 往返）。
  - 前端 10 项通过：`npm test`（逐句定位/边界、分项差值、中文标签映射）。
  - 构建：`npm run build` 通过。
  - 浏览器实测：Playwright 7 项通过，截图见 `web/e2e/screenshots/`（精听、精听结果、查词、生词复习、前测结果、后测结果、学习进展、错题、窄屏、资料详情、写作待评分、外部成绩）。
- **遗留/待确认**：正式后端接管与契约冻结、登录认证、口语/写作评分量表、真实素材授权。

### TASK-EL-002 集成记录（2026-12-19）

- **合并策略**：以 TASK-EL-003 已集成后端为唯一应用与迁移基线，迁入 TASK-EL-002 的计划及活动 API；删除重复 FastAPI 入口和重复初始迁移，避免形成两套模型与 OpenAPI。
- **接口契约**：新增 `GET/POST /api/plans`、`GET/PATCH /api/plans/{planNo}`、计划活动读写及 `GET /api/overview`，字段对齐 TASK-EL-001 网页的 `PlanInput`、`Plan` 与 `Overview`。
- **数据迁移**：新增 `daily_minutes` 字段迁移，既有计划以 60 分钟为兼容默认值；计划考试量尺与状态迁移由服务端校验。
- **验证**：合并后端测试、计划 API CRUD/量尺/活动周期测试及迁移测试共 55 项通过；Ruff 检查通过。项目使用 `backend/pyproject.toml` 固定检查规则。
- **仍未实现**：生产登录认证、内容维护者后台/API 与计划自动活动生成；这些属于未确认的产品决策，不包含在本次已推送提交的合并范围。

### 自动执行全过程补充（2026-12-19）

- TASK-EL-MY-001–004：新增“我的”个人学习中心，聚合真实学习概览、连续学习、错题、生词与 AI 口语历史，支持模块筛选和复习入口；文档见 `1-req-my-EL.md`、`1.1-onto-my-EL.md`、`1.2-menupages-my-EL.md`、`2-prd-my-EL.md`、`3-task-my-EL.md`。

- TASK-EL-004：计划自动活动生成。创建计划后按周期生成五项技能轮转活动，活动日期受计划周期约束；已补充集成测试。
- TASK-EL-004 增强：修改计划周期、考试方向或每日时长时自动重算活动；新增 `POST /api/plans/{planNo}/generate` 幂等重建接口。
- TASK-EL-008：开发演示登录界面、学生/教师测试账号填充与角色展示、退出流程；真实后端认证仍为后续任务。
- TASK-EL-010：邮箱注册/登录、密码找回、密码哈希、签名令牌、个人数据所有权及数据库共享认证限流；重置链接 30 分钟有效且一次性使用，重置密码后旧令牌撤销。邮箱验证和角色权限管理仍待后续实现。
  - 限流策略：注册 5 次/IP/15 分钟，登录 10 次/IP/15 分钟，找回密码 5 次/IP/15 分钟；超过返回 429「操作太频繁，请 15 分钟后再试」。
  - 状态：实现完成；前端类型检查、47 项 Vitest、生产构建、Python Ruff、认证安全单测和 Chromium 登录/注册/找回密码用例 7 项通过。Alembic 离线 SQL 生成通过；PostgreSQL 集成测试与迁移回滚因本机 55433 未启动而待验证。
- 后续缺口已登记为 TASK-EL-005（认证与维护后台）、TASK-EL-006（测评校准与报告）、TASK-EL-007（部署与移动端），按可用内容和权限决策分阶段实现。

### TASK-EL-011：AI 口语文字形成性评分

- **目标/映射**：结束 AI 口语练习后按四项评分并保存历史；REQ-EL-AI-012、PRD AI 口语增补；涉及 Learner、SpeakingSession、SpeakingTurn、SpeakingFeedback 与页面 `/practice/speaking/ai`、`/practice/speaking/ai/history/:sessionNo`。
- **验收标准**：四项各 0–5、总分 /20 由服务端计算；分项证据/建议以中文展示；评分仅基于文字、不评发音/不映射正式考试分数；结构无效或 AI 未配置不保存；每次重评追加历史。
- **单元测试**：评分 schema 范围、额外字段拒绝、分数总计和结果解析边界。
- **集成测试**：真实 PostgreSQL 创建完成会话、调用评分、确认 SpeakingFeedback 追加并能由所有者历史回读；未结束会话返回 409、错误输出不落库。
- **端到端/手工验证**：Chromium 完成对话→结束→评分→历史回看，检查免责声明和错误/加载状态，留截图。
- **依赖/优先级**：TASK-EL-008 已有文字会话和 AI 服务；P1。真实模型凭据和 PostgreSQL 服务可用后补真实调用验收。
- **状态**：实现完成；Vitest、Ruff、后端 schema 单测、真实 PostgreSQL 集成（6 项）和 Playwright 评分 UI 测试通过；真实模型调用仍因未配置服务端密钥待验收。

### TASK-EL-008：AI 口语文字陪练

- **状态**：任务草案，待用户确认。
- **目标**：在现有口语练习模块内交付可持久化的 AI 文字情景对话、适量语言建议、练习总结与历史回看。
- **优先级/阶段**：P1 / 学习闭环增强。
- **映射需求**：REQ-EL-AI-001–011；NFR-EL-AI-001–005；PRD §3、§4.1、§7、§8。
- **涉及本体类**：Learner、SpeakingSession、SpeakingTurn、SpeakingFeedback、SpeakingScenario。
- **涉及页面**：`/practice/speaking`、`/practice/speaking/ai`、`/practice/speaking/ai/history`。
- **依赖**：已确认 AI 口语需求、本体及页面清单；模型供应商、服务端调用协议、限额和数据政策须先在 ADR 记录。开发/测试可在无凭据时验证明确的未配置状态；真实 AI 验收需有用户提供/配置的有效服务端密钥。认证尚未实现，沿用固定演示学习者，不得扩展为多用户部署。

#### TASK-EL-008A：服务端模型适配、持久化与 API

- **目标**：新增 SpeakingSession/Turn/Feedback 数据模型及迁移，提供会话创建、流式对话、结束总结、历史列表/详情接口；模型凭据只由后端读取。
- **工作内容**：
  - 实现 SPS/SPT/SPF 业务编号、关系/索引、会话状态与迁移回滚。
  - 以可配置服务端模型适配器生成英文对话和少量语言建议；逐 token 使用 SSE 返回，结束总结也通过 SSE 返回。
  - 提示词要求结构化 Markdown 并剥除模型可能返回的 Markdown 围栏；持久化模型标识、提示词版本和生成内容，每次新生成新增记录。
  - 增加输入长度校验、请求超时/异常处理、并发/频率保护；失败时不得写入伪造助手轮次或反馈，并保留可重试边界。
  - 固定演示学习者所有权校验，历史 API 仅返回该学习者会话；OpenAPI 同步。
- **验收标准**：迁移可升级/回滚；会话、消息和反馈落库可回读且不覆盖历史；模型不可用/无密钥返回可理解的中文错误；响应流为 SSE；服务端配置密钥不出现在 OpenAPI、日志或客户端响应。
- **测试**：
  - **单元测试**：场景/难度/输入长度校验、业务编号、SSE 事件与 Markdown 解析、失败状态和“失败不伪造内容”行为、提示词版本记录。
  - **集成测试**：连接真实 PostgreSQL 验证迁移、创建/追加轮次/结束总结/历史读取、所有权过滤、事务回滚；模型 HTTP 边界使用可控本地测试服务验证流式与超时，不 mock 数据库。
  - **端到端/手工验证**：真实配置模型凭据后调用 API 完成一轮对话及总结；另验证未配置密钥、服务超时和 4xx 输入错误。
- **文档**：更新 OpenAPI、`run.md` 模型配置/启动/成本限额说明、ADR 及 CHANGELOG。

#### TASK-EL-008B：AI 口语陪练网页

- **目标**：在现有口语模块加入中文场景/考试方向/难度选择、英文对话界面、反馈总结和个人历史页面。
- **工作内容**：
  - 在 `/practice/speaking` 增加 AI 陪练入口；实现 `/practice/speaking/ai` 与 `/practice/speaking/ai/history`。
  - 逐步消费 SSE，按批次更新对话，不逐 token 重绘整页；显示中文生成中、重试、未配置、失败状态；输入在请求失败后保留。
  - 正确渲染结构化 Markdown/去围栏内容；AI 反馈显著标明“学习建议，不是正式考试评分”。
  - 完成时显示总结；历史列表可进入详情重看对话和反馈；所有面向用户的类别和状态均中文化。
- **验收标准**：浏览器完成“进入口语页—选话题/难度—多轮文字交流—结束并看总结—历史回看”；刷新历史详情仍可读；小屏布局可用；无麦克风权限或音频控件。
- **测试**：
  - **单元测试**：场景中文映射、SSE 分块解析（含跨块/断流/错误）、Markdown 展示、加载/失败/重试和会话结束状态。
  - **集成测试**：前端 API 适配器与真实后端联调，验证创建、流式交互、结束、历史列表/详情和错误提示。
  - **端到端/手工验证**：Playwright/浏览器实测完整核心路径、刷新后历史回看、模型失败重试、窄屏展示并截图留证。
- **依赖**：TASK-EL-008A 的接口契约及新增路由已在 `1.2-menupages-EL.md` 登记。

#### TASK-EL-008C：场景、检查与交付文档

- **目标**：将 AI 口语练习纳入端到端场景和交付说明。
- **工作内容**：更新 `5-scenario-EL.md`，逐步注明页面/操作/API/数据/断言；覆盖已配置及未配置模型服务、历史隔离、请求失败和重试。完成后机械核对路由、API、模型、状态机和前端 mutation 覆盖；增补 `4-checklist-EL.md`，同步 `run.md` 与 `pmdocs/CHANGELOG.md`。
- **验收标准**：测试场景与真实路由/API/状态码/错误文案一致；检查清单有逐项证据；运行文档和变更日志反映实际功能及配置前提。
- **测试/验证**：单元、真实 PostgreSQL 集成、前后端联调和浏览器端到端均有可复核结果；完成安全/配置审查，不在文档/截图中泄漏密钥。

### TASK-EL-009：shadcn/ui 基础组件接入与计划表单试点

> 依据：`pmdocs/changes/2026-12-19-006-shadcn-ui-adoption.md`（用户已确认方案边界）
> 状态：已完成；strict typecheck/build、Vitest 与计划表单 Playwright 通过。

- **目标**：在不升级既有 React 18.3.1、TypeScript 5.6.3 strict、Vite 5.4.11、Tailwind CSS 3.4.15 的前提下建立 shadcn/ui 风格基础组件层，并用计划表单作为一个试点；保留 Bootstrap，不做全站重设计。
- **映射**：REQ-EL-001–003；PRD 公共组件规划（目标计划表单、表单反馈）；涉及类：Learner、LearningPlan；页面：`/plans/new`、`/plans/:planNo/edit`；不新增实体、页面或 API。
- **工作内容**：
  - 核对官方 Vite/Tailwind v3 安装指引与依赖 peer 约束；在现有 `@/*` 别名、Tailwind config、CSS 导入顺序上做最小配置，不盲目覆盖配置文件。
  - 添加 shadcn/ui 兼容的 `cn` helper 和基础组件源码，首批限定 Button、Input、Label、Textarea、Select、Card、Badge、Alert、Skeleton、Dialog；继续使用现有 lucide-react；与业务 `components/Card.tsx` 区分，避免破坏现有导入契约。
  - 将 `PlanForm` 作为唯一首轮试点迁移，保持字段语义、校验逻辑、中文提示、提交回调、禁用/错误状态不变。
  - Bootstrap 与 Font Awesome 仍保留；核对 Bootstrap reset 与组件样式交互。若发生冲突，限定修复范围，不在本任务顺手移除 Bootstrap。
  - 更新 ADR、`run.md`、本任务执行记录、`4-checklist-EL.md`、`5-scenario-EL.md` 和 CHANGELOG。
- **验收标准**：依赖树无 React 主版本冲突；strict typecheck、build、Vitest 通过；计划表单创建/编辑流程语义不变；桌面和窄屏浏览器实测可用，表单交互与错误提示有截图；Bootstrap 保持安装和导入；新增组件有可访问名称、键盘可操作控件及明确状态。
- **单元测试**：组件变体、禁用态、Label/输入关联、Alert/Skeleton 渲染语义；PlanForm 考试选择、量尺字段、校验错误、提交中/失败态回归；不允许 `skip`/`only`。
- **集成测试**：使用 Testing Library 与实际组件 DOM 验证表单输入、校验消息及 `onSubmit` payload；这是前端任务，不涉及数据库，不以 mock DB 代替。
- **端到端/手工验证**：Playwright 实测登录后进入计划新建页、填写/提交有效表单、检查无效输入提示及窄屏布局；截图留存在 `web/e2e/screenshots/`。更新 `5-scenario-EL.md` 的计划场景及 UI 组件回归断言。
- **依赖**：本变更提案及用户确认；实施前官方指引/peerDependencies 核验通过。若核验发现需升级上述固定版本或变动 Bootstrap，停止并提交新影响评估。

#### 全功能验收与 DoD

- 单元测试覆盖纯逻辑和异常边界；集成测试使用真实 PostgreSQL；E2E 浏览器实测核心用户路径并留截图。
- 前端 typecheck/build、后端 Ruff/pytest 及迁移 upgrade/downgrade 通过。
- 真实 AI 生成需在用户可控的服务端配置下实测；没有有效凭据时将该项标记为受阻，不能以测试替身冒充真实 AI 验收。
- 本阶段不部署生产、不向真实多用户开放；认证和供应商数据政策未就绪前保持演示环境边界。
- 所有测试和文档证据完成后再勾选任务。

#### TASK-EL-008 执行记录（2026-12-19）

- **已实现**：后端新增 `SpeakingSession`、`SpeakingTurn`、`SpeakingFeedback` 及 Alembic 迁移；新增创建/列表/详情、SSE 对话和 SSE 总结 API；前端新增 `/practice/speaking/ai` 与 `/practice/speaking/ai/history` 页面、Markdown 展示、流式读取和错误/重试状态。
- **文档**：已更新 `run.md`、`ADR-EL-003-ai-speaking-coach.md`、`5-scenario-EL.md`、`4-checklist-EL.md`、`pmdocs/CHANGELOG.md`。
- **已验证**：后端新增文件 Ruff 通过；Python 编译通过；Alembic upgrade SQL 生成通过；前端 `npm test` 42 项通过，`npm run build` 通过；Playwright AI 核心路径 1 项通过并生成 2 张截图。
- **受限项**：当前机器 Docker PostgreSQL 55432/55433 未启动，真实 PostgreSQL 集成测试无法执行；当前未配置 `LLM_API_KEY`/`LLM_MODEL`，真实模型生成验收待配置后补测。未以测试替身冒充真实 AI 验收。

#### TASK-EL-009 执行记录（2026-12-20）

- **实现**：新增 `components/ui/` 的 Button、Input、Label、Textarea、Select、Card、Badge、Alert、Skeleton、Dialog；新增 `cn()`。Vite 增加现有 `@/*` alias 对应，保留现有 Bootstrap、React 18.3.1、Vite 5.4.11、TypeScript 5.6.3 strict、Tailwind 3.4.15。
- **试点**：计划创建/编辑表单迁移为 Button/Input/Label，增加 label/id 和错误描述关联；业务校验及提交 payload 保持不变。
- **验证**：`npm run build` 通过；`npm test` 47 项通过；Playwright 计划创建/错误校验与 390px 窄屏实测 1 项通过，截图 `web/e2e/screenshots/17-plan-form-mobile.png`。
- **边界**：Bootstrap 未移除，其他页面未迁移；完整全站 E2E 未在本任务重跑。

### TASK-EL-012：认证表单密码显隐与注册登录修复

> 自动确认：用户已授权自动执行全过程。变更依据：`pmdocs/changes/2026-12-20-001-auth-registration-password-visibility.md`。

- **目标/映射**：满足 REQ-EL-AUTH-006–007；PRD 认证体验增补；涉及类：Learner；页面：`/login`、`/register`、`/forgot-password`。不新增实体或 API。
- **实现**：抽取可访问的 `PasswordField`，登录、注册、新密码与确认密码均默认掩码，可独立显隐且不丢值；修正 Learner 编号解析偏位；区分邮箱唯一冲突与其他数据库冲突；把 Playwright 前后端切到隔离的 `lingualab_el_e2e` 数据库和独立端口。
- **单元/集成测试**：PasswordField 测试默认掩码、显隐、值保留和 aria 状态；真实 PostgreSQL 测试演示账号后续编号为 `LRN-2026-0002`、`0003`，并覆盖注册后同邮箱密码登录。
- **端到端/手工验证**：Chromium 实测三类认证表单独立显隐、实际注册新用户、退出并用相同邮箱密码登录；截图 `web/e2e/screenshots/18-password-visibility.png`。确认测试准备只重建 E2E 专用数据库，不触碰开发库。
- **验收/状态**：后端认证与编号集成测试、前端 Vitest/typecheck/build、Playwright 认证显隐及注册登录用例全部通过；运行说明、场景、检查清单、变更日志同步。状态：已实现并完成本地验收。

### TASK-EL-013：排行榜与自律天数

> 自动确认：用户已授权自动执行全过程。变更依据：`pmdocs/changes/2026-12-20-002-engagement-leaderboard.md`。

- **目标/映射**：实现 REQ-EL-ENGAGE-001–003；涉及类：Learner、LearnerStudyDay；页面：`/leaderboard`。
- **实现**：新增每日学习记录表与迁移；新增 `GET /api/engagement`、`POST /api/engagement/check-in`、`GET /api/engagement/leaderboard`；完成计划活动自动写入当日记录；新增中文排行榜页面和导航入口。
- **单元/集成测试**：真实 PostgreSQL 验证打卡幂等、连续天数、计划活动自动打卡、排行榜排序与所有者排名；Pydantic 校验分钟上下限。
- **端到端/手工验证**：Chromium 实测 `/leaderboard` 今日打卡、按钮变为“今日已打卡”、统计卡、个人排名和中文表格，截图 `web/e2e/screenshots/19-leaderboard-streak.png`。
- **验收/状态**：迁移 upgrade/downgrade、Ruff、后端集成测试、前端 Vitest/typecheck/build、Chromium 核心路径均通过；状态：已实现并完成本地验收。

### TASK-EL-014：写作练习 AI 形成性评分（CHG-2026-12-20-003）

> 用户已确认任务范围和测试方案，并授权一次真实模型验收；仅发送自编无个人信息作文，不发送真实用户作文。

- 按 `3-task-ai-writing-EL.md` 实现服务端评分与 WRF 追加存储、写作页 SSE/历史、文档及验收；须覆盖单元测试、真实 PostgreSQL 集成、Chromium E2E、typecheck/build。
- 真实供应商验收与自动化测试分开；密钥只读取本地服务端配置，不回显；禁止未授权生产部署。

### TASK-EL-015：DeepSeek AI 口语助手可靠性与语音闭环

> 自动确认：用户已授权自动执行全过程。依据 `CHG-2026-12-20-008`；修改前读取并遵循 `run.md`、本任务、变更提案、PRD、本体、页面清单、需求和 ADR。

- **目标/映射**：实现 REQ-EL-AI-012–022 与 NFR-EL-AI-006–009；PRD CHG-2026-12-20-008。涉及类 SpeakingSession、SpeakingTurn、SpeakingFeedback、ModelCallMetric；页面 `/practice/speaking/ai`、`/practice/speaking/ai/history`、`/practice/speaking/ai/history/:sessionNo`。不新增用户业务实体或页面。
- **工作**：
  - 统一 DeepSeek 服务适配器；分类清洗错误，限制输入/上下文/评分请求，避免 SSE 断流时重复写入；验证回复 Markdown 和评分 schema。
  - 新增 ASR API：只收 WAV/Ogg Opus，8 MiB/120 秒限制；内存处理，清空临时缓冲；用户确认转写后才进入文字输入。
  - 新增 TTS 音频接口；默认朗读已显示的英文回应，中文反馈不读；停止/关闭并支持偏好恢复。
  - 增加非敏感调用指标；审计日志/异常响应不泄露 key、Authorization、音频、转写或供应商原文。
  - 完成可访问状态、错误/加载文案、窄屏处理，更新 OpenAPI、ADR、run、场景、检查表、CHANGELOG。
  - 提供受控后端 CLI 配置/连通性诊断，只输出是否配置、模型别名、脱敏结果与耗时；连通性默认关闭、明确使用 16 token 合成短句。
- **验收**：Chat/ASR/TTS 走服务端 DeepSeek；语音主动触发并明确告知；只有确认转写才能发送/持久化；不支持/拒权/无效音频/超限/空转写有中文恢复路径；错误分类稳定、无敏感日志；断流重试不重复学习者轮次；TTS 失败不阻断阅读和聊天；自动朗读仅英文 AI 回应。真实服务验收需有效 DeepSeek key 与三个能力权限，未具备则如实阻塞。
- **单元测试**：错误分类映射、围栏清理、结构化反馈校验、输入/上下文/请求边界、WAV MIME/尺寸/时长校验、ASR 表单响应解析、英文回应抽取、模型配置与敏感值清洗；禁止 skip/only。
- **集成测试**：真实 PostgreSQL 验证历史/反馈追加与失败不落库；本地可控 HTTP 服务覆盖 Chat SSE、ASR multipart、TTS 音频、401/403/404/429/超时/断流/畸形 JSON；音频验证不得写媒体目录或 DB；迁移 upgrade/downgrade 往返。禁止 mock DB。
- **端到端/手工验证**：Chromium 走通会话、录音权限允许/拒绝、转写编辑确认后发送、默认朗读/停止/关闭、总结/评分/历史、断流重试与窄屏；录屏/截图留证。真实 DeepSeek Chat/ASR/TTS 单独记录非敏感状态与耗时。
- **依赖/优先级**：DeepSeek 官方 API 规格及 `LLM_BASE_URL=https://api.deepseek.com/v1`、`LLM_MODEL=deepseek-flash`；P0，本迭代执行。
- **状态**：已完成并验证。后端 Ruff 通过、pytest 102 项通过（含真实 PostgreSQL、迁移往返及 ASR/Chat/TTS 受控 HTTP）；前端 typecheck、Vitest 51 项、build、Chromium E2E 22 项通过。真实 DeepSeek Chat/TTS 成功；TTS 合成短音频经 DeepSeek ASR 往返成功；运行诊断仅输出脱敏类别/耗时，不输出模型内容或密钥。截图 `web/e2e/screenshots/21-ai-speaking-transcript-confirm.png`。

### TASK-EL-013 增补：首页自律与排行榜卡片（CHG-2026-12-20-009）

- **目标/映射**：在现有首页 `/` 右下角展示 REQ-EL-ENGAGE-002/003 已定义的连续天数、累计天数、我的排名及前三名；不新增页面、接口、数据实体或排名口径。
- **实现**：复用 `GET /api/engagement` 和 `GET /api/engagement/leaderboard?limit=3`；卡片可进入 `/leaderboard`，窄屏适配，API 失败时提供中文恢复提示。
- **单元测试**：无额外业务计算；由 TypeScript 构建检查卡片字段契约与条件渲染。
- **集成测试**：复用现有 engagement API 的 PostgreSQL 集成覆盖；首页 E2E 使用受控 API 响应验证展示。
- **端到端/手工验证**：Chromium 在 1440×900 与 390×844 检查右下定位/不溢出、统计及前三名中文展示，并点击完整排行榜链接；另验证接口故障恢复提示；截图保存到 `web/e2e/screenshots/22-home-streak-leaderboard*.png`。
- **验收/状态**：`npm run build` 与 `npx playwright test e2e/home-engagement.spec.ts`（2 项）通过。状态：已实现并完成本地验收。
# TASK-EL-016：全站夜间模式（CHG-2026-12-20-010）

> 自动确认：用户已授权自动执行全过程。

- [x] 目标/映射：实现 REQ-EL-UI-001、NFR-EL-UI-001、PRD-FUNC-EL-UI-001；涉及 Learner 的本地显示偏好（非业务持久化实体）；所有现有页面，无新增路由/API。
- [x] 实现：新增全局 ThemeProvider；启动时读取 `linguahub:theme`，切换时同步 DOM 主题属性与本地存储；导航提供中文可访问的切换控件；覆盖全局色板、Tailwind/Bootstrap 常见表面与首页暖色组件。
- [x] 单元测试：覆盖默认浅色、已有夜间偏好恢复、切换反映在 DOM、选择写回 localStorage；无 `skip`/`only`。
- [x] 集成测试：Testing Library 验证主题 provider 更新 DOM 并持久化；无需数据库/API。
- [x] 端到端/手工验证：Chromium 实测首页菜单切换、导航到“我的”、刷新保持、切回浅色；截图/trace 存放 Playwright `test-results`。
- [x] 验收：Vitest 53 项、typecheck、build 和指定 Chromium E2E 1 项通过；运行说明、场景、检查清单与 CHANGELOG 同步。
- **状态**：已实现并本地验证完成。
- [ ] 依赖/优先级：现有 React/Tailwind/Bootstrap；P1，无新增依赖。
# 变更追加：CHG-20261221-001

本轮开发任务见 `3-task-ai-modes-EL.md`；自动确认：用户已授权自动执行全过程。

## 变更追加：CHG-20261221-003

自动确认：用户已授权自动执行全过程。TASK-EL-MINI-001–006、分层测试、运行和ADR任务见 `3-task-mini-EL.md`；五轮结果见 `4-checklist-mini-EL.md`；端到端脚本见 `5-scenario-mini-EL.md`。当前不能关闭原生UI/真机/发布门禁。
## CHG-20261221-002 追加：情境任务

自动确认：用户已授权自动执行全过程。TASK-EL-JRN-001～006及分层测试见 [专项任务](3-task-journey-EL.md)。后端与网页已验收；小程序代码/编译完成，真实AppID运行时及生产验收未完成，不关闭总交付门禁。

## CHG-20261223-002 追加：通用 AI 助手

自动确认：用户已授权自动执行全过程。TASK-EL-AIA-001–004、分层测试与实现状态见 [`3-task-ai-agent-EL.md`](3-task-ai-agent-EL.md)，五轮检查和浏览器截图证据见 [`4-checklist-ai-agent-EL.md`](4-checklist-ai-agent-EL.md)。
