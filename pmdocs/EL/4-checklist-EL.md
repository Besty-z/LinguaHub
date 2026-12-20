# EL 学习模块检查清单与取证记录（TASK-EL-003）

> 自动确认：用户已授权自动执行全过程  
> 执行日期：2026-12-19  
> 范围：学习练习、资料与测评模块（12 条路由与对应接口）  
> 用途：本次交付的逐项取证，同时作为后续回归基线。

## 自动执行补充检查（2026-12-19）

- [x] 计划创建自动生成周期活动：`backend/app/services/plan_generator.py`。
- [x] 活动日期受计划周期约束，集成测试覆盖 8 周计划生成 40 项活动。
- [x] 前端 42 项 Vitest、TypeScript 类型检查和 Vite 生产构建通过。
- [x] 后端计划 API 集成测试 4 项通过。

### 未闭环项

- 邮箱注册与生产令牌认证已落地；写作练习 AI 形成性评分见 TASK-EL-014；维护者后台、人工评分工作流、移动端和生产部署仍需独立迭代。

## 登录界面补充检查（2026-12-19）

- [x] 无会话访问学习路由会跳转 `/login`，开发学生账号登录及退出通过 Chromium 实测。
- [x] 教师测试账号登录后导航显示“教师”，避免固定标记成学生。
- [x] 开发环境不接受任意账号密码；仅接受页面提供的演示账号。
- [x] 生产构建隐藏开发测试账号，登录表单调用邮箱认证 API。
- [x] Playwright 3 项通过；截图：`web/e2e/screenshots/13-login.png`。
- [ ] 邮箱验证、角色授权和完整安全评审仍未完成，完整账号产品尚不适合公开运营。

## 注册与认证补充检查（2026-12-19）

- [x] 密码使用 PBKDF2-HMAC-SHA256 + 随机盐，不以明文落库。
- [x] 邮箱唯一；注册/登录返回有时效的签名令牌。
- [x] 生产环境个人接口要求令牌，并且缺少生产密钥时认证拒绝签发令牌。
- [x] 前端 API 客户端、计划适配器、SSE 请求发送 Bearer 令牌。
- [x] 生产 Vite 包机械搜索不含 `student@demo.local`、`teacher@demo.local` 或演示密码。
- [x] 前端构建、类型检查、单元测试和注册/登录浏览器流程通过。
- [ ] PostgreSQL 认证集成和迁移上下滚动未验证：本机 55433 测试 PostgreSQL 未运行，Docker 引擎不可用。
- [x] 密码找回采用 30 分钟一次性随机令牌，数据库只保存令牌 SHA-256 哈希。
- [x] 生产找回链接由 SMTP 发出；SMTP 未配置时返回服务不可用，开发环境提供测试令牌。
- [x] Chromium 找回与 429 限流提示流程通过；邮件实际投递未执行，认证数据库端到端仍受测试库未启动阻塞。
- [x] PostgreSQL 共享限流：注册 5/IP/15 分钟，登录 10/IP/15 分钟，找回 5/IP/15 分钟；HMAC 标识不保存 IP 明文。
- [ ] PostgreSQL 并发计数/迁移在线测试未运行：本机测试数据库和 Docker 未启动。

## TASK-EL-011 口语评分检查（2026-12-20）

- [x] 评分仅处理文字记录；四项分数由结构校验限定 0–5，总分由服务端相加。
- [x] 模型输出须通过 schema 后才保存；没有配置 AI 返回 503；未完成会话返回 409。
- [x] 评分提示词、模型 ID、反馈类型及内容随每次评分追加保存；历史页展示最新一条。
- [x] 评分 UI 用中文标签、依据、建议和非官方/不评发音边界声明。
- [x] Unit schema、Chromium 评分/历史路径通过；组件及全量前端测试通过。
- [x] PostgreSQL 持久化集成验证：`pytest tests/integration/test_speaking_api.py -q`，6 项通过，包含未结束会话 409、完成后评分追加及历史读取。
- [ ] 真实模型输出未验证：当前未配置 `LLM_API_KEY`/`LLM_MODEL`，模拟 SSE 只用于验证应用行为。

### 五轮检查记录

1. **需求、文档、任务一致性**：通过。`REQ-EL-AI-012`、CHG-2026-12-19-007、TASK-EL-011、`5-scenario-EL.md` 对“文字形成性评分、四项各 0–5、总分 /20、不评价发音、不映射官方分数”的口径一致；集成测试覆盖完成条件与历史追加。
2. **架构、数据模型、状态机、API 与权限**：通过。评分路由依赖当前学习者并通过 `learner_id` 取会话；只接受 `completed` 会话；反馈使用既有 `SpeakingFeedback`，业务编号 SPF，历史按会话归属读取。PostgreSQL 集成测试 6 项通过。
3. **代码质量、安全、性能与错误处理**：通过。Pydantic 严格拒绝额外字段、分数边界 0–5；非法输出不落库；AI 未配置返回 503；SSE 错误用中文反馈。`ruff check app/routers/speaking.py app/services/speaking_ai.py app/schemas.py tests/unit/test_speaking_score_schema.py` 与 Python 编译检查通过。
4. **测试有效性、场景、UI 与可访问性**：通过。评分 UI 使用中文维度、依据、建议和限制说明；Vitest 49 项、评分 Chromium E2E 1 项通过，截图为 `web/e2e/screenshots/13-ai-speaking.png` 与 `14-ai-speaking-history.png`。浏览器测试使用 SSE 测试桩，不能证明真实模型质量。
5. **部署、配置、回滚、监控与最终回归**：通过（本地交付范围）。Alembic 离线 SQL 生成成功；新增评分不引入迁移；前端 typecheck/build 通过；评分 PostgreSQL 集成测试 6 项通过。真实模型和生产部署未执行，分别受服务端密钥缺失和未授权生产变更边界限制。

#### 本轮闭环

- 修正文档中过时的 PostgreSQL 未启动记录；实际运行时 `db`、`test-db` Compose 服务均在运行，评分集成测试 6 项通过。
- 复核评分结果经过结构校验、服务端计算总分并以新反馈行追加；会话所有权、未完成状态和模型配置错误均有接口测试覆盖。
- 真实模型输出仍待服务端配置有效凭据后验收；未用测试桩结果代替真实 AI 验收。

## TASK-EL-012 认证显隐与注册登录检查（2026-12-20）

- [x] 回归测试先复现 Learner 编号冲突：演示用户存在时旧实现返回已占用编号 `LRN-2026-0001`；修复后编号测试确认依次生成 `LRN-2026-0002/0003`。
- [x] 真实 PostgreSQL `test_auth.py` + `test_numbering.py`：9 项通过，覆盖邮箱规范化、真实注册/登录、重复邮箱与编号续增。
- [x] 显隐控件默认掩码、独立切换、输入保留；测试断言 `aria-pressed` 与 `aria-controls`，按钮为原生键盘可操作元素。
- [x] 登录、注册、重置密码与确认密码均使用共享组件；所有标签仍唯一关联输入框。
- [x] E2E 真实注册后退出并以同邮箱/密码登录成功；显隐及注册/找回浏览器路径通过 Chromium。
- [x] E2E 初始化只重建 `lingualab_el_e2e`，API 8001、Vite 5174 与 CORS 均限于测试配置；不会对默认开发库运行清理脚本。
- [x] Vitest 50 项、strict typecheck、production build 通过；测试截图 `web/e2e/screenshots/18-password-visibility.png`。

### 五轮检查记录

1. **需求、文档、任务一致性**：REQ-EL-AUTH-006–007、CHG-2026-12-20-001、TASK-EL-012、PRD 和场景均描述默认掩码、显隐保值、连续业务编号及真实注册重登闭环；无新增页面/API/实体。
2. **架构、数据模型、状态机、API 与权限**：复用 Learner、既有登录和注册接口；编号取值与 `LRN-{年}-{4位序号}` 一致。认证接口仍返回 Bearer token；E2E 隔离开发数据。数据库集成通过。
3. **代码质量、安全、性能与错误处理**：密码不进入日志或 URL；显示动作只切换输入 type；编号唯一冲突不再伪装成邮箱冲突；未知完整性冲突返回通用错误。后端 Ruff 与编译检查通过。
4. **测试有效性、场景、UI 与可访问性**：50 项 Vitest；真实注册/登出/重登和所有密码页面的 Playwright Chromium 断言通过。显隐按钮有明确名称、`aria-pressed`、`aria-controls`、焦点样式；截图留存。
5. **部署、配置、回滚、监控与最终回归**：无数据库迁移；生产构建通过。E2E 测试准备校验固定数据库名后才重建专用测试库；默认开发库不被 E2E 初始化触碰。生产环境未部署。

#### 本轮闭环

- 修复 learner number 流水号切片偏位引发的新注册冲突；新增测试先失败后通过。
- 将注册错误映射限定到邮箱唯一索引冲突，避免误导性的“邮箱已注册”。
- 修复 E2E 测试准备对默认数据库的全量清理风险；今后测试账号保存在隔离 E2E 数据库。
- 登录、注册、密码重置和确认密码框均可见性切换；真实浏览器注册重登通过。

## A. 文档与契约

## TASK-EL-013 排行榜与自律天数检查（2026-12-20）

- [x] 新增实体和业务编号前置设计：`LearnerStudyDay.study_day_no` 使用 `STD-{年}-{4位序号}`；`learner_id + study_date` 唯一。
- [x] `GET /api/engagement`、`POST /api/engagement/check-in`、`GET /api/engagement/leaderboard` 均依赖当前学习者；排行榜不返回邮箱。
- [x] 手动打卡幂等：重复打卡不增加天数，只更新当天分钟/积分上限；计划活动完成自动记录当天学习。
- [x] 连续天数边界：今天没有记录时当前连续为 0；历史日期按自然日计算最长连续。
- [x] 排序证据：当前连续天数、累计学习天数、积分降序，同分按业务编号稳定排序；个人 `my_rank` 与行内 `is_me` 一致。
- [x] 真实 PostgreSQL 集成 `test_engagement_api.py` 与计划 API：7 项通过。
- [x] Alembic 在专用 `lingualab_el_e2e` 库执行 `downgrade e2a19d7c` 后 `upgrade head` 成功。
- [x] Chromium 排行榜页面通过，截图 `web/e2e/screenshots/19-leaderboard-streak.png`；前端 50 项 Vitest、typecheck/build 通过。

### 五轮检查记录

1. **需求、文档、任务一致性**：REQ-EL-ENGAGE-001–003、CHG-2026-12-20-002、TASK-EL-013、页面清单和场景均覆盖每日记录、连续规则、排行榜排序和隐私边界；无口头未登记页面。
2. **架构、数据模型、状态机、API 与权限**：新增记录表使用外键级联、唯一约束和业务编号；打卡接口仅写当前学习者；计划活动自动记录复用同一服务；排行榜只输出脱敏展示字段。真实数据库测试通过。
3. **代码质量、安全、性能与错误处理**：分钟输入 1–600 校验；重复打卡无重复行；空排行榜保留当前学习者；前端错误以中文 alert 展示；Ruff、Python 编译、TypeScript strict 和 build 通过。
4. **测试有效性、场景、UI 与可访问性**：集成测试覆盖幂等、连续、自动触发和排序；Chromium 实测打卡按钮状态、统计卡、表格和个人排名；表格表头中文，个人标记清晰，移动端使用横向滚动。
5. **部署、配置、回滚、监控与最终回归**：迁移 downgrade/upgrade 往返成功；OpenAPI 已重新生成并包含三个 engagement 路径；E2E 只使用专用数据库；全后端 pytest、Ruff、前端测试/构建和排行榜 E2E 通过。

#### 本轮闭环

- 新增每日学习记录实体、迁移、统计服务、打卡/排行榜 API 和 `/leaderboard` 页面。
- 计划活动完成自动写入学习日，手动打卡重复请求保持幂等。
- 文档链、OpenAPI、运行说明、CHANGELOG 和场景脚本已同步。

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 需求/本体/页面/PRD/任务文档齐全 | `pmdocs/EL/` 下 6 份文档 | 通过（草案阶段产出） |
| 变更单覆盖新增枚举与字段 | `pmdocs/changes/2026-12-19-001-EL-learning-module.md` | 通过 |
| 技术取舍有 ADR | `pmdocs/EL/adr/ADR-EL-002-learning-module.md` | 通过 |
| OpenAPI 契约可导出 | `backend/openapi.json`，25 个路径 | 通过 |
| 路由与页面清单已同步状态 | `1.2-menupages-EL.md` 12 条状态为「已实现」 | 通过 |

## B. 数据与迁移

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 迁移可从空库建库 | `pytest tests/integration/test_migration.py`（upgrade head） | 通过 |
| 迁移可回滚 | 同一测试 `downgrade base` 后核心表不存在 | 通过 |
| 业务编号格式与唯一性 | `tests/integration/test_numbering.py`：`TSTX-2026-0001/0002` | 通过 |
| 中文释义可检索 | `test_search_by_chinese_definition`（`可持续` → sustainable） | 通过 |
| 种子数据为自编示例 | `backend/app/seed.py` 资料来源与 `permission_note` | 通过 |
| 听力音频可生成并托管 | `backend/media/listening/*.wav`，共 10 个文件 | 通过 |

## C. 接口功能

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 资料筛选与来源字段 | `test_resources.py`（IELTS+listening、非法方向 400） | 通过 |
| 题目默认不泄露答案 | `test_resource_questions_hide_answer_key` | 通过 |
| 客观题判分与错题入库 | `test_wrong_answer_creates_mistake_and_retry_clears` | 通过 |
| 主观题返回待评分且无自动分 | `test_subjective_practice_is_pending_review` | 通过 |
| 听力问题句标记/取消/越界 | `test_listening_detail_and_mark_toggle` | 通过 |
| 词汇收藏幂等、状态更新、移出 | `test_vocabulary.py` | 通过 |
| 错题重练后状态迁移 | `misclassified → cleared`，见 `test_practice.py` | 通过 |
| 前后测 A/B 题目不重叠 | `test_forms_use_disjoint_questions_and_hide_answers` | 通过 |
| 分项计分与待评分技能 | 前测 80/80：听力 30、阅读 30、词汇 20；口语/写作待评分 | 通过 |
| 四六级/雅思不混算 | `test_tracks_are_reported_separately` | 通过 |
| 外部成绩量尺上限校验 | `test_score_over_scale_is_rejected` | 通过 |

## D. 页面与交互

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 中文枚举不渲染 code | `web/src/labels.ts` + `labels.test.ts` | 通过 |
| 逐句播放/上一句/下一句/重听 | `SentencePlayer.tsx` + E2E 第 1 例 | 通过 |
| 原文显示/隐藏与问题句标记 | E2E 第 1 例，刷新后标记仍为 1 句 | 通过 |
| 查词→收藏→复习→状态→移出 | E2E 第 2 例 | 通过 |
| 错题解析与重练 | E2E 第 3 例 | 通过 |
| 前后测加载 A/B 卷与提交 | E2E 第 4 例 | 通过 |
| 进展页分项变化与方向隔离 | E2E 第 4 例，六级 -30/-30/0，四级未完成 | 通过 |
| 窄屏布局 | E2E 第 5 例，390×844 | 通过 |
| 加载/错误/空状态 | 页面统一使用 `Loading`、`ErrorBox`、`EmptyState` | 通过 |

## E. 测试与构建

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 后端单元测试 | `pytest tests/unit`（14 项） | 通过 |
| 后端集成测试（真实 PostgreSQL） | `pytest tests/integration`（28 项） | 通过 |
| 后端合计 | `pytest` → 42 passed | 通过 |
| 前端单元测试 | `npm test` → 10 passed | 通过 |
| 类型检查/构建 | `npm run build` | 通过 |
| 浏览器端到端 | `playwright test` → 7 passed | 通过 |
| 无跳过/only 测试 | 测试文件检索 `skip|only` | 通过 |

## F. 浏览器实测证据

截图目录：`web/e2e/screenshots/`

| 文件 | 覆盖路径 |
| --- | --- |
| `01-listening.png` | 精听页、题目列表、逐句原文、已标记 1 句 |
| `02-listening-result.png` | 听力提交后的判分与解析 |
| `03-vocabulary-search.png` | 查词结果与已收藏状态 |
| `04-vocabulary-review.png` | 生词复习页、已掌握状态 |
| `05-assessment-pre-result.png` | 六级前测 80/80、分项与待评分、逐题回显 |
| `06-assessment-post-result.png` | 六级后测 20/80 |
| `07-progress.png` | 六级前后测变化；四级/雅思未完成、量尺独立 |
| `08-mistakes.png` | 错题解析、重练后移出 |
| `09-mobile-listening.png` | 390×844 窄屏精听页 |
| `10-resource-detail.png` | 资料详情：来源、原始链接、使用条件 |
| `11-writing-pending.png` | 写作提交后「未接入自动评分」提示 |
| `12-exam-results.png` | 外部成绩录入结果 |

## G. 授权与评分边界

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 不复制未授权原文 | 资料仅登记 `source_name/source_url`；站内题目为自编 | 通过 |
| 音频非真题 | 种子脚本生成合成提示音，页面与 `run.md` 标注 | 通过 |
| 不污染正式测评自动评分边界 | 前后测写作/口语仍为待评分；写作练习 AI 分仅保存在 PracticeAttempt 关联记录，不进入 TestAttempt/SkillScore | 通过 |
| 外部成绩不混算 | 独立表与独立页面，进展页只用软件内前后测 | 通过 |

## H. 回归基线命令

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest

cd ..\web
npm test
npm run build
npm run e2e
```

## I. 遗留与风险

1. 后端由本模块临时实现，需与后端负责人的正式实现按 `openapi.json` 对齐后替换。
2. 邮箱注册及令牌认证已实现；真实 PostgreSQL 注册/登录/密码重置集成测试通过。演示身份仅允许开发环境使用；邮箱验证、角色授权及安全运营流程仍待完成。
3. 口语文字形成性评分已实现并通过本地数据库集成验证；当前不评发音、不映射官方考试量尺。写作练习 AI 形成性评分已实现并通过测试，仍不提供人工评分人/复核流程。
4. 真实听力音频、题库与词典授权未确认；当前内容仅用于功能演示。

## J. TASK-EL-008 AI 口语陪练增补检查

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 会话/轮次/反馈实体及业务编号 | `models.py`、`c31f8c77_ai_speaking.py`、SPS/SPT/SPF | 通过 |
| SSE 对话与总结接口 | `routers/speaking.py`；AI E2E 流式事件断言 | 通过 |
| 模型密钥仅服务端配置 | `config.py`、`.env.example`、ADR-EL-003；前端不读取 key | 通过 |
| 未配置模型的中文错误 | `test_unconfigured_ai_returns_clear_error` | 通过 |
| 失败不伪造 AI 内容 | SSE 异常分支不写 assistant/feedback；前端保留输入 | 通过 |
| Markdown 围栏与基础格式展示 | `MarkdownContent.tsx`；AI E2E | 通过 |
| 个人历史所有权边界 | `owned_session` 查询含 learner_id；5-scenario 边界步骤 | 通过 |
| 前端核心路径浏览器实测 | `speaking-ai.spec.ts`；`13-ai-speaking.png`、`14-ai-speaking-history.png` | 通过 |
| 真实模型服务调用 | ADR/run 配置说明 | 受限：当前环境未配置真实密钥 |

### TASK-EL-008 检查记录

- 新增 AI 口语文字陪练会话、轮次和反馈落库及 Alembic 迁移；失败调用不写入伪造 AI 回复。
- 新增 SSE 流式对话/总结、中文错误状态、历史详情与所有权过滤；前端构建、42 项单元测试和 AI E2E 通过。
- 当前环境 PostgreSQL 55432/55433 未启动，因此真实 PostgreSQL 集成测试未能执行；模型服务未配置，真实模型生成验收待补。

## K. TASK-EL-009 shadcn/ui 接入检查

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| React/Vite/TypeScript/Tailwind 版本未升级 | `web/package.json`、`npm ls --depth=0` | 通过：React 18.3.1、Vite 5.4.11、TS 5.6.3、Tailwind 3.4.15 |
| `tailwind-merge` 与 Tailwind v3 匹配 | `web/package.json` 锁定 v2.6.2 | 通过 |
| `@/*` 在 TypeScript 和 Vite 构建中均解析 | `web/tsconfig.json`、`web/vite.config.ts`、`npm run build` | 通过 |
| 新组件与 Bootstrap class 解耦 | `web/src/components/ui/` class 检查；Bootstrap 保留 | 通过 |
| 表单标签、错误关联和业务提交不回退 | `PlanForm.test.tsx`、47 项 Vitest | 通过 |
| 浏览器验证表单校验、创建及窄屏 | `ui-plan-form.spec.ts`；`17-plan-form-mobile.png` | 通过 |
| Bootstrap 是否移除 | `web/package.json`、`web/src/main.tsx` | 未移除，符合范围 |

### TASK-EL-009 检查记录

- 官方 shadcn/ui Vite 说明确认现有项目走手动配置；Radix peer 范围接受 React 18。未运行会覆盖既有文件的 CLI 初始化。
- `npm run build` 通过，`npm test` 47 项通过，Playwright 针对计划表单的桌面/窄屏核心操作 1 项通过。
- 只迁移计划表单试点；未进行 Bootstrap 全量移除或全站视觉回归，列为后续范围。

## L. TASK-EL-014 写作练习 AI 形成性评分

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 写作主观作答归属/题型边界 | `backend/app/routers/practice.py` `_owned_writing_attempt`；真实 PostgreSQL API 测试 | 通过 |
| 评分 schema 与量尺计算 | `backend/app/services/writing_ai.py`；`tests/unit/test_writing_ai_score.py` | 通过：合法/越界/缺字段/未知字段/舍入边界覆盖 |
| 追加记录、历史排序和业务编号 | `WritingAiScoreRecord`、迁移 `f83a1c4e`；`test_writing_ai_api.py` | 通过：真实 PostgreSQL，两次评分保留两条记录 |
| SSE 失败不写分、原作答保留 | `test_writing_ai_api.py`；Playwright 写作评分场景 | 通过 |
| 正式测评隔离 | `TestAttempt`/`SkillScore` 代码路径未变；全套前后测 E2E | 通过 |
| 真实模型兼容性 | 真实配置调用 `writing_ai`，仅自编无个人信息作文；不持久化 | 通过：结构校验有效、返回量尺内分数；未向用户输出密钥或模型原文 |
| 浏览器核心路径与中文展示 | `web/e2e/writing-ai.spec.ts`；截图 `20-writing-ai-score.png` | 通过：提交、评分、重评、历史及边界声明 |
| 全量回归 | 后端 Ruff + pytest；前端 Vitest/typecheck/build；Chromium 全套 E2E | 通过：Vitest 51 项；Playwright 21 项；后端 pytest 全绿 |

### TASK-EL-014 检查记录

- 修复历史 API response schema 漏返回 `attempt_no` 后，重跑真实 PostgreSQL 集成测试通过。
- AI 结果经结构校验后服务端计算总分并追加 WRF 记录；失败只发 SSE error，不保存伪分；真实模型验收使用合成作文，结果未落入用户数据库。
- 未部署生产；未使用真实用户作文；前后测评分逻辑和数据未改动。

## M. TASK-EL-015 DeepSeek AI 口语助手优化

- [x] A1 配置安全：DeepSeek key 只服务端读取；`.env.example` 为空值，前端 bundle 仅调用本站 API（证据：`config.py`、bundle 搜索）。
- [x] A2 受控诊断：`python -m app.diagnostics.speaking_ai` 只输出配置存在和模型别名；仅显式 `--connectivity` 发送 ≤16 token 合成短句（诊断单测 + CLI 实测）。
- [x] A3 服务错误：Chat/ASR/TTS 三个 DeepSeek 路由、401/403/404/429/超时分类正确；受控 HTTP + 真实合成服务测试通过。
- [x] B1 音频边界：PCM16 WAV/Ogg Opus、120 秒/8 MiB，超限/格式错误拦截；`speaking_api`、WAV/Ogg 单测和 `a31c9e8b` 迁移检查通过。
- [x] B2 音频隐私：不建音频业务表、不写媒体文件/请求体日志；只在请求中处理并释放缓冲，确认文本才保存。
- [x] C1 对话幂等：转写只回填不自动发送；失败不伪造 AI 记录；相同失败输入重试复用 learner turn（PostgreSQL 集成 + transcript-confirm E2E）。
- [x] C2 频率/上下文：Chat 20 轮/24k 字符、每会话 40 轮；共享 HMAC 频率限流；评分每会话最多 5 次（路由及 `AuthRateLimit`）。
- [x] D1 教学输出：回应/建议结构验证；评分 schema 四项范围和文字证据校验；不评价发音/不映射官方分（schema/API/UI 测试）。
- [x] D2 TTS 边界：服务端只提取结构化「对话回应」英文；默认开启、可关闭/停止；TTS 故障不阻断文字（API/E2E）。
- [x] E1 UI/可访问性：拒麦克风可文字输入；转写确认；录音/生成/朗读有中文状态和 aria-live；390px 核验导航不再遮挡，截图 `21-ai-speaking-transcript-confirm.png`。
- [x] E2 交付验证：pytest 102、Vitest 51、Playwright 22、Ruff/typecheck/build、迁移往返及 CLI 连通性通过；OpenAPI/run/CHANGELOG/场景已同步。

### TASK-EL-015 五轮检查记录（自动执行全过程）

- 第 1 轮（需求/文档/任务一致性）：REQ-012–022/NFR-006–009 映射 TASK-EL-015；onto、menu、PRD、run、scenario 与实现边界一致；修正遗留 25 MB 文档值为 8 MiB；TASK 号码与既有写作 TASK-EL-014 不冲突。通过。
- 第 2 轮（架构/数据/API/权限）：Chat/ASR/TTS 均服务端代理；ASR/TTS 需 Learner 身份并按 HMAC 学习者标识共享限频；session 详情/写入仍按所有者过滤；只有转写确认提交后持久化 `input_source`/文字；迁移 `a31c9e8b` upgrade/downgrade 往返通过。通过。
- 第 3 轮（代码/安全/性能/错误处理）：错误正文/授权头不外传；Chat 有 20 轮/24k 字符上下文限制、40 轮会话上限、重试复用最后失败 learner turn；评分 ≤5 次/会话；音频请求上限在读取流中限制并立即释放引用；日志指标仅能力/别名/耗时/类别。Ruff + 102 tests 通过。通过。
- 第 4 轮（测试/E2E/UI/可访问性）：Chromium 全量 22 项通过，含拒绝麦克风、模拟录音到转写回填但不自动发送、默认朗读故障降级、历史回看和窄屏覆盖；截图确认修复导航换行遮挡，见 `web/e2e/screenshots/21-ai-speaking-transcript-confirm.png`。Vitest 51、typecheck/build 通过。通过。
- 第 5 轮（部署/配置/回滚/监控/回归）：真实 DeepSeek 合成 Chat/TTS 成功；TTS 生成音频再 ASR 识别成功；数据库迁移往返及 E2E 健康启动通过。未部署生产；DeepSeek 供应商数据处理/保留条款仍须上线前核验。`run.md` 和 CHANGELOG 已同步。通过（部署前隐私条款保留为门禁）。

### TASK-EL-015 检查记录

- 修复了 React StrictMode 下卸载清理标记使录音回调被误丢弃的问题，并用浏览器模拟录音确认路径复验。
- 浏览器截图发现窄屏 sticky 导航换行遮挡内容；改为手机端单行横向滚动、桌面端自适应高度，并复测 390px 视口通过。
- 修复 assistant 回复/总结格式校验测试夹具，确保无结构输出不会被当成成功保存。
- 新增 ASR 内容来源迁移、Ogg Opus 120 秒页粒度校验、TTS 仅允许结构化英文对话段；复查无敏感内容写入音频表/文件/日志。

## N. 首页自律与排行榜卡片（CHG-2026-12-20-009）

- [x] N1 页面边界：复用首页 `/`，没有添加路由、API 或存储对象（`HomePage.tsx`、`HomeEngagementWidget.tsx`）。
- [x] N2 数据展示：展示现有接口返回的连续天数、累计天数、个人排名和前三名；名称、排名和天数均为中文展示（`HomeEngagementWidget.tsx`）。
- [x] N3 交互与失败态：完整榜单链接打开 `/leaderboard`；请求失败出现中文 `role=alert`（Chromium E2E、组件实现）。
- [x] N4 响应式：1440×900 卡片上边框与“生词复习”入口上边框对齐；390×844 保持紧凑并在视口内（`home-engagement.spec.ts` 断言与截图）。
- [x] N5 验收：Vite/TypeScript build 通过；首页 Chromium 2 项用例通过（正常展示/跳转 + API 故障提示）并留桌面、窄屏截图。

### CHG-2026-12-20-009 检查记录

- 发现首页卡片 E2E 榜单模拟响应未稳定命中，修正为独立匹配摘要和排行榜路由后用例通过。
- 确认首页仅挂载自律组件；个人汇总和榜单继续由既有 API 提供，错误状态可见且不显示原始接口错误码。

## O. 全站夜间模式（CHG-2026-12-20-010）

- [x] O1 需求/文档一致性：REQ-EL-UI-001、PRD-FUNC-EL-UI-001、TASK-EL-016 与本地存储实现一致；自动确认授权已记录。
- [x] O2 架构/数据边界：主题仅存储于 `linguahub:theme`，无数据库/API/权限变更；ThemeProvider 包裹路由应用。
- [x] O3 代码/错误处理：localStorage 不可用时安全降级浅色；根属性和系统 color-scheme 同步；主题色集中覆盖常见 Tailwind/Bootstrap 表面。
- [x] O4 测试/UI/可访问性：Vitest 53 项通过；Chromium 实测菜单切换、页面跳转、刷新持久化、切回浅色、390px 窄屏；控件提供中文名称；截图 `web/e2e/screenshots/23-night-mode-desktop.png`、`23-night-mode-mobile.png`。
- [x] O5 运行/最终回归：typecheck、build、E2E 通过；5174 端口原有进程未停止，E2E 在 5175/8002 运行；仅使用项目专用 E2E 数据库。

### CHG-2026-12-20-010 五轮检查记录

1. 需求/文档：需求、页面清单、PRD、任务均注明自动确认，范围为现有页面且无新增 API。
2. 架构/状态：唯一状态源为 ThemeProvider；只有 light/dark；localStorage 为浏览器本地显示偏好。
3. 代码/安全：无外部请求或敏感信息；storage 访问受 try/catch 保护。浏览器发现 body 被错误套用表面背景，已拆分为背景变量并回归验证。
4. 测试/UI：Vitest 53/53；Chromium 1/1，通过切换/跨路由/刷新/恢复/390px 窄屏；截图 `web/e2e/screenshots/23-night-mode-desktop.png`、`23-night-mode-mobile.png`。首次 E2E 暴露首页切换位于折叠菜单，测试按真实交互修正。
5. 部署/回归：`npm run typecheck`、`npm run build` 通过；未部署生产。E2E 默认端口冲突后增加可配置端口，改用空闲端口运行；原进程保持不变。
