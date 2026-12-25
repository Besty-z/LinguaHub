# EL 学习模块端到端业务场景（TASK-EL-003）

> 环境：学习开发 PostgreSQL（55432） + Playwright 专用 PostgreSQL（55433/`lingualab_el_e2e`） + FastAPI E2E（8001） + Vite E2E（5174）  
> 演示学习者：`LRN-2026-0001`（林小满）  
> 数据基线：自编示例题库；听力音频为合成提示音  
> 执行方式：`npm run e2e`（仅重建专用 E2E 数据库并留截图；不会清理开发库或自助注册账号）

> 自动确认：用户已授权自动执行全过程。

## 场景 0：登录、角色识别与退出（开发环境）

**步骤**
1. 无本地会话时访问 `/`，确认跳转 `/login`。
2. 点击「学生」测试账号并登录，确认进入首页且导航显示学生角色。
3. 退出后以「教师」测试账号登录，确认导航显示教师角色。
4. 输入非演示账号密码，确认提示「账号或密码错误，请使用测试账号一键填充」。

**断言与实测**
- Playwright：`web/e2e/login.spec.ts` 3 项通过。
- 截图：`web/e2e/screenshots/13-login.png`。
- 生产构建隐藏测试账号入口并使用邮箱登录 API；开发演示账号只在开发构建出现。

## 场景 0.1：学生邮箱注册

**步骤**
1. 从 `/login` 进入 `/register`，填写昵称、邮箱、至少 8 位密码及确认密码。
2. 密码不一致时确认表单提示并阻止请求；一致时调用 `POST /api/auth/register`。
3. 注册成功后持有 Bearer 令牌并进入学习总览；使用邮箱和密码可通过 `POST /api/auth/login` 再次登录。

**断言与实测**
- 后端集成脚本：`backend/tests/integration/test_auth.py`；含重复邮箱、弱密码、错误密码和 `/api/me` 令牌身份断言。
- API 断言：`POST /api/auth/register` 新账号返回 201、重复邮箱返回 409「该邮箱已注册，请直接登录」；错误登录返回 401「邮箱或密码错误」；带令牌 `GET /api/me` 返回对应学习者编号与昵称。
- 浏览器：`web/e2e/login.spec.ts` 覆盖确认密码校验与注册 API 成功响应后的会话落地（成功响应由浏览器测试桩返回）；截图 `web/e2e/screenshots/15-register.png`。
- 密码以 PBKDF2-HMAC-SHA256 哈希存储；密码明文不落库。个人接口生产模式要求有效 Bearer 令牌。
- 注册尚未增加邮箱验证/验证码；注册、登录和密码找回的限流见场景 0.3。

### 场景 0.1a：真实注册账号退出后重新登录

1. 打开 `/register`，输入唯一邮箱、昵称、至少 8 位密码和确认密码，提交真实 `POST /api/auth/register`。
2. 确认接口返回 201，页面进入学习总览；导航显示该邮箱。
3. 退出并在 `/login` 输入相同邮箱、密码，提交 `POST /api/auth/login`。
4. 确认返回首页并显示同一邮箱与学生身份；认证集成还断言登录返回同一 `learner_no`。

【接口/数据】真实 Chromium 流程运行于 `lingualab_el_e2e`，演示学习者占用 `LRN-2026-0001`，新注册账号编号从 `LRN-2026-0002` 继续。`backend/tests/integration/test_numbering.py` 覆盖 0002、0003 连续编号；`test_auth.py` 覆盖注册后登录。

### 场景 0.1b：密码显隐

1. 登录、注册、密码重置页中的所有密码框初始 `type=password`。
2. 点击显隐按钮（辅助名称如「显示密码：确认密码」）后，仅对应字段切换为文本并保留值；再次触发「隐藏密码：确认密码」恢复掩码。
3. 注册/重置的密码与确认密码分别切换，互不影响；按钮可通过键盘触发并暴露 `aria-pressed` 与 `aria-controls`。

【浏览器断言】`web/e2e/login.spec.ts` 实测登录、注册、找回密码场景；组件单测覆盖值保留与状态。截图：`web/e2e/screenshots/18-password-visibility.png`。

## 场景 0.2：密码找回

1. 打开 `/forgot-password`，提交已注册邮箱；`POST /api/auth/password-reset/request` 返回通用提示，开发环境提供一次性测试令牌，生产环境发送邮件链接。
2. 打开令牌链接，设置至少 8 位新密码并确认；`POST /api/auth/password-reset/confirm` 返回「密码已重置，请使用新密码登录」。
3. 使用旧令牌再次提交时，断言 400「重置链接已失效，请重新申请」；新密码登录成功。

浏览器找回流程使用 API 测试桩；真实 PostgreSQL 单次令牌与改密行为由 `backend/tests/integration/test_auth.py` 集成验证。真实 SMTP 邮件投递尚未执行；截图 `web/e2e/screenshots/16-forgot-password.png`。

## 场景 0.3：认证请求限流

- 同一 IP 在 15 分钟内第 6 次注册、第 11 次登录或第 6 次找回密码请求返回 HTTP 429，文案「操作太频繁，请 15 分钟后再试」。
- PostgreSQL `auth_rate_limits` 通过 action + HMAC 客户端标识原子递增，多个服务进程共用计数；不持久化 IP 明文。
- 浏览器 429 提示通过 Playwright 测试桩实测；接口计数和并发语义需 PostgreSQL 集成测试复核。

## 场景 7：口语文字形成性评分与历史复看

1. 在 `/practice/speaking/ai` 完成至少一轮文字对话并结束练习。
2. 点击「生成口语评分」；`POST /api/speaking/sessions/{sessionNo}/score` 以 SSE 返回 JSON 评分并追加保存为 `SpeakingFeedback.feedback_type=formative_score`。
3. 检查总分为四项 0–5 分之和（满分 20），页面展示内容完成、词汇、语法、文字连贯四项及依据、建议和“不评价发音/非正式考试分数”说明。
4. 打开 `/practice/speaking/ai/history/{sessionNo}`，确认最新评分可回看；再次评分追加一条历史，不覆盖旧记录。

【实现断言】未结束会话返回 409「请先结束本次练习，再生成评分」；AI 未配置返回 503「AI 口语服务尚未配置，请联系管理员」；评分结构不合法返回 SSE 错误「评分结果格式异常，未保存，请重新生成」。`backend/tests/integration/test_speaking_api.py` 使用真实 PostgreSQL 验证评分追加持久化、历史读取及未完成会话拒绝（6 项通过）。Chromium 端到端使用 SSE 测试桩验证评分展示与历史回看；真实模型调用待配置服务端密钥后复测。

## 场景 8：排行榜与自律天数

1. 打开 `/leaderboard`；页面调用 `GET /api/engagement` 和 `GET /api/engagement/leaderboard?limit=20`。
2. 点击「今日打卡 +30 分钟」；`POST /api/engagement/check-in` 返回 `checked_in_today=true`、`current_streak=1`、`total_days=1`，按钮变为「今日已打卡」。
3. 再次点击或刷新页面；断言累计学习天数仍为 1，重复操作没有增加记录。
4. 在计划详情完成一个计划活动；`PATCH /api/plans/{planNo}/activities/{activityNo}` 返回 done=true，`LearnerStudyDay` 当日记录自动写入或更新。
5. 查看排行榜；表格展示排名、昵称、学习者编号、当前连续、累计天数和积分，不展示邮箱；个人排名与 `my_rank` 一致。

【实现断言】`LearnerStudyDay` 以 `learner_id + study_date` 唯一；今天没有记录时当前连续为 0；连续自然日从今天向前回溯。排序为当前连续天数、累计学习天数、积分降序，同分按业务编号稳定排序。真实 PostgreSQL 测试脚本 `backend/tests/integration/test_engagement_api.py`；Chromium 截图 `web/e2e/screenshots/19-leaderboard-streak.png`。

## 场景 1：六级听力逐句精听与问题句标记

**真实数据**
- 题目 `QST-2026-0001`（六级听力，5 句），音频 `/media/listening/QST-2026-0001.wav`，正确答案 A。
- 资源 `RES-2026-0001`（六级听力精听示例，自编、站内托管）。

**步骤**
1. 打开 `/practice/listening`，考试方向选择「大学英语六级」。
2. 点击「下一句」，再点击第 3 句原文，点击「重听本句」。
3. 点击第 2 句的旗帜按钮标记问题句。
4. 刷新页面，确认标记仍在。
5. 选择 A 并提交答案。

**断言与实测**
- `GET /api/practice/listening/QST-2026-0001` 返回 `segments` 5 段，且 `marked_positions` 包含 1（刷新后仍为 `[1]`）。
- 页面显示「已标记 1 句（5 句）」；句段高亮与播放位置一致。
- 提交返回 `is_correct=true`、`score=10`、`answer_key=A`，解析非空。
- 截图：`web/e2e/screenshots/01-listening.png`、`02-listening-result.png`。

## 场景 2：查词、收藏与生词复习

**真实数据**
- 词条 `VOC-2026-0001`（mitigate，释义「减轻，缓解（不良影响）」）。

**步骤**
1. 打开 `/vocabulary/search`，输入 `mitigate` 查询。
2. 点击「收藏」。
3. 进入 `/vocabulary/review`，标记「已掌握」。
4. 点击「移出生词本」。

**断言与实测**
- `POST /api/vocabulary/VOC-2026-0001/favorite` 幂等，返回 `saved=true`、`status=new`。
- `GET /api/vocabulary/review` 包含该词条；`PATCH .../review/VOC-2026-0001 {"status":"mastered"}` 后状态为 `mastered`。
- `DELETE .../favorite` 后复习列表不再包含该词条。
- 截图：`03-vocabulary-search.png`、`04-vocabulary-review.png`。

## 场景 3：阅读答错、错题解析与重练

**真实数据**
- 六级阅读首题 `QST-2026-0005`，正确答案 B。

**步骤**
1. 打开 `/practice/reading`，第 1 题选择 A 并提交。
2. 打开 `/review/mistakes`，查看标准答案与解析。
3. 选择 B 重新提交。

**断言与实测**
- 提交错答返回 `is_correct=false`、`mistake_no` 非空，错题记录状态为 `new`。
- 错题详情返回 `question.answer_key=B` 且 `explanation` 非空。
- 重练返回 `is_correct=true`、`status=reviewing`，提示「回答正确，可选择移出错题复习或继续保留」。
- 选择「移出错题复习」调用 `PATCH /api/mistakes/{no}`（`status=cleared`）后状态变为 `cleared`；作答历史保留在 `practice_attempts`。
- 截图：`08-mistakes.png`。

## 场景 4：六级前测 / 后测与分项进展

**真实数据**
- 蓝图 `ABP-2026-0001`（大学英语六级综合前后测，A 卷前测、B 卷后测）。
- 客观题满分 80（听力 30、阅读 30、词汇 20），写作/口语各 10 分待评分。

**步骤**
1. 打开 `/progress`，在六级卡片点击「前测（A 卷）」。
2. 作答：听力 B、阅读 B、词汇 A；写作/口语填写草稿。
3. 提交试卷。
4. 返回进展页，点击「后测（B 卷）」。
5. 作答：听力 A、阅读 A、词汇 A；写作/口语填写草稿。
6. 提交后返回进展页。

**断言与实测**
- 前测生成 `TAT-2026-0001`：`total_score=80`、`max_total=80`；分项 听力 30、阅读 30、词汇 20；`pending_skills=["speaking","writing"]`。
- 后测生成 `TAT-2026-0002`：`total_score=20`；听力 0、阅读 0、词汇 20。
- `GET /api/progress?exam_track=CET6`：前测 80、后测 20、`total_delta=-60`；分项变化 听力 -30、阅读 -30、词汇 0。
- 结果页逐题回显包含用户答案、标准答案与解析；写作/口语显示「待评分」，无自动分数。
- 截图：`05-assessment-pre-result.png`、`06-assessment-post-result.png`、`07-progress.png`。

## 场景 5：四六级与雅思成绩隔离

**步骤**
1. 在 `/progress` 查看三个考试方向。
2. 仅完成六级前后测，四级与雅思保持未测。

**断言与实测**
- 六级卡片：`80 / 80`、`20 / 80`、总分变化 `-60`。
- 四级卡片：前测/后测均显示「未完成」，量尺为「四级 710 分制」。
- 雅思卡片：均显示「未完成」，量尺为「雅思 9 分制」。
- `GET /api/progress?exam_track=CET4` 的 `pre` 为 `null`，未混入六级数据。
- 截图：`07-progress.png`。

## 场景 6：资料目录与来源展示

**步骤**
1. 打开 `/resources`，筛选考试方向「雅思」、技能「听力」。
2. 打开任意自编资料详情。
3. 打开外部链接资料详情。

**断言与实测**
- `GET /api/resources?exam_track=IELTS&skill=listening` 返回项均包含 `IELTS` 与 `listening` 标签。
- 自编资料 `RES-2026-0007`：`access_method=hosted`、`source_name=LinguaHub 自编示例库`、`permission_note` 说明自编可托管。
- 外链资料 `RES-2026-0009`：`access_method=link`、`source_url=https://cet.neea.edu.cn/`，说明仅索引、不复制原文。
- 详情页展示来源、原始链接、提供方式、权限状态与使用条件。

## 场景 7：口语/写作的评分边界

**步骤**
1. 打开 `/practice/writing`，选择六级题目并提交草稿。
2. 打开前后测结果页，查看写作/口语分项。

**断言与实测**
- 口语练习仍按既有规则待评分；写作练习提交返回 `status=pending_review`、`score=null`，提示作文已保存并可单独请求 AI 练习反馈。
- 测评结果中写作/口语状态为「待评分」，不计入 `total_score`，进展页同样标注「待评分」。
- 写作 AI 练习评分仅关联 PracticeAttempt，不修改测评结果或学习进展。
- 页面与 `run.md` 均未出现「系统自动评分」的表述。

## 场景 11：写作练习 AI 形成性评分与重评历史（TASK-EL-014）

**测试准备**：使用已配置的开发服务端模型配置；自动 E2E 用测试 SSE 响应，不调用真实供应商。单次真实模型验收已使用自编作文样例，不使用真实用户作文。

| 步骤 | 端/页面 | 操作 | 接口/数据 | 断言 |
| --- | --- | --- | --- | --- |
| 1 | 网页 `/practice/writing` | 选择六级写作题，输入英文作文并提交 | `POST /api/practice/questions/{questionNo}/attempts`；建立 `PracticeAttempt` | HTTP 200；`status=pending_review`、`score=null`；作文已保存，AI 评分入口可见 |
| 2 | 网页 `/practice/writing` | 点击「生成 AI 评分」并等待完成 | `POST /api/practice/attempts/{attemptNo}/ai-score`，`text/event-stream`；新增 `WritingAiScoreRecord` | 收到 `delta` 与 `complete`；记录编号以 `WRF-` 开头；四维各 0–5；服务端总分按 `round(max_score*sum/20,1)` 得出且不超过题目满分 |
| 3 | 网页 `/practice/writing` | 点击「重新评分」并展开历史 | `GET /api/practice/attempts/{attemptNo}/ai-scores` | 新评分追加而非覆盖；列表按最新优先；旧评分仍可见 |
| 4 | API 边界 | 对空作文、未配置服务、未知/他人作答请求评分/历史 | `/api/practice/attempts/{attemptNo}/ai-score`、`/ai-scores` | 空作文 400「作文内容为空，无法评分」；未配置 503「AI 写作评分服务尚未配置，请联系管理员」；不存在/非本人记录 404「写作练习记录不存在」；失败不创建有效评分记录 |
| 5 | 测评隔离 | 打开同一考试方向前后测结果与 `/progress` | `TestAttempt`、`SkillScore` 和进展 API | 写作练习 AI 评分不进入前后测总分、分项成绩或进展统计；评分卡显示「AI 写作练习反馈仅供学习参考，不是官方考试评分。」 |

**覆盖审计增补**：新增 2 个 practice API 路径（评分 SSE、评分历史），新增 WritingAiScoreRecord/WRF 编号及 Requested→Generated→Validated→Persisted/Failed 状态；已覆盖网页 `/practice/writing` 的提交、评分、重评和历史读取 mutation。

## 场景 8：外部考试成绩独立记录

**步骤**
1. 打开 `/exam-results`，录入雅思 6.5（2026-11-01）。
2. 返回列表确认记录。
3. 删除记录。

**断言与实测**
- 初始列表含 `EXR-2026-0001`（四级 480，2026-06-15）。
- 新增返回 `result_no` 以 `EXR-` 开头，`scale_id=IELTS-9`。
- 录入 CET4 800 分被拒绝，提示「成绩超出该考试量尺上限」。
- 删除后列表不再包含该记录；`/progress` 数据不受影响。

## 场景 9：AI 口语文字陪练与历史回看（TASK-EL-008）

**测试准备**：开发环境配置 `LLM_BASE_URL`、`LLM_MODEL` 和 `LLM_API_KEY`；未配置时执行步骤 2，验证 503 错误分支。固定演示学习者 `LRN-2026-0001`。

| 步骤 | 端/页面 | 操作 | 接口/数据 | 断言 |
| --- | --- | --- | --- | --- |
| 1 | 网页 `/practice/speaking` | 点击「开始 AI 口语陪练」 | 跳转 `/practice/speaking/ai` | 页面显示场景、考试方向、难度、话题输入和「AI 反馈仅作学习建议，不是正式考试评分」 |
| 2 | 网页 `/practice/speaking/ai` | 选择「旅行出行」、难度「入门」，输入英文表达并发送 | `POST /api/speaking/sessions`；随后 `POST /api/speaking/sessions/{sessionNo}/turns`，响应 `text/event-stream` | 成功时收到 `delta` 与 `complete` 事件，显示英文回复和表达建议；未配置模型时返回 HTTP 503「AI 口语服务尚未配置，请联系管理员」，输入保留 |
| 3 | 网页 `/practice/speaking/ai` | 点击「结束并生成小结」 | `POST /api/speaking/sessions/{sessionNo}/summary`，SSE | 显示「表达亮点」「待改进点」「建议复习表达」中文总结，状态为已完成 |
| 4 | 网页 `/practice/speaking/ai/history` | 打开最近练习 | `GET /api/speaking/sessions` | 列表显示中文场景、考试方向、难度、对话条数和完成状态 |
| 5 | 网页 `/practice/speaking/ai/history/{sessionNo}` | 点击记录并刷新页面 | `GET /api/speaking/sessions/{sessionNo}` | 对话轮次和总结可回看；三类记录均归属 `LRN-2026-0001` |
| 6 | API 边界 | 使用不存在或其他学习者的 `sessionNo` 请求详情 | `GET /api/speaking/sessions/{sessionNo}` | 返回 HTTP 404「口语练习记录不存在」，不得泄露内容 |

**覆盖审计**：覆盖新增网页路由 2 条、创建/列表/详情/对话/总结端点、SpeakingSession/Turn/Feedback 实体、`InProgress/Completed/Failed` 状态及前端发送/结束/历史查询 mutation；语音录制与正式考试评分属于明确不做项。

## 场景 10：计划表单 UI 组件试点（TASK-EL-009）

**测试准备**：启动前端开发服务器；Playwright 使用 fixture API，不依赖数据库重置；视口 390×844。登录状态为演示学生 `student@demo.local`。

| 步骤 | 端/页面 | 操作 | 接口/数据 | 断言 |
| --- | --- | --- | --- | --- |
| 1 | 网页 `/plans/new` | 登录状态进入新建计划，检查考试方向按钮、输入框、标签和说明 | shadcn/ui Button/Input/Label；无网络请求 | 页面标题为「创建学习计划」；四级/六级/雅思显示中文；表单控件有可访问中文名称 |
| 2 | 网页 `/plans/new` | 清空「当前英语起点」并提交 | 前端 `validatePlanInput` | 错误以 role=alert 显示「此项为必填」；输入 `aria-invalid=true` 且 `aria-describedby` 指向错误说明 |
| 3 | 网页 `/plans/new` | 选择「雅思」，填起点「雅思 5.5」、目标 6.5 并提交 | 默认 fixture adapter 的 `createPlan(input)`；本次无 HTTP 请求；生成 `PLN-{当年}-{4位序号}` | 跳转计划详情；显示起点与中文「雅思」，提交字段与既有业务语义不变 |
| 4 | 网页 `/plans/new` | 以 390×844 窄屏检查表单并留截图 | `web/e2e/screenshots/17-plan-form-mobile.png` | 页面可滚动、字段和提交按钮可见/可操作；Bootstrap 全局样式未覆盖新组件 |

**覆盖审计**：无新增路由、API、数据集或状态机；核对 `PlanForm` 的全部提交字段（exam/startLevel/targetScore/weeks/dailyMinutes）、错误映射、考试选择按钮和 submit mutation；新增组件单测覆盖按钮禁用、标签关联、Alert/Skeleton 语义。

## 场景 11：DeepSeek 口语对话、ASR 确认、TTS 与恢复（TASK-EL-015）

**测试准备**：服务端 `.env` 设置 DeepSeek base URL、模型 ID 与密钥；生产前核实 ASR/TTS 权限及供应商处理条款。单测/E2E 使用受控本地服务；真实服务仅用合成短句，不截图/记录密钥。测试身份使用已有登录演示账号或认证测试账号。

| 步骤 | 端/页面 | 操作 | 接口/数据 | 断言 |
| --- | --- | --- | --- | --- |
| 1 | 网页 `/practice/speaking/ai` | 查看录音告知，默认不录音；主动开始再停止录音 | `POST /api/speaking/transcribe`，`audio/wav` body；前端把录制 Blob 转为 16-bit PCM WAV | 权限允许时显示识别中；转写只回填输入框，不自动发送。未确认的内容不产生 `SpeakingTurn`；上限 120 秒/8 MiB。 |
| 2 | 网页 `/practice/speaking/ai` | 编辑识别文字后点击发送 | `POST /api/speaking/sessions`；`POST /api/speaking/sessions/{sessionNo}/turns`，SSE | 只保存最终提交的文本；模型成功时 `delta` 后 `complete`，显示英文回应及最多两条中文建议；默认只请求英文片段 TTS。 |
| 3 | 网页 `/practice/speaking/ai` | 关闭朗读或点停止，再发送下一轮 | `POST /api/speaking/tts` JSON `text`；响应 `audio/wav` | 关闭偏好持久化在本机；停止后不继续播放。TTS 故障提示中文但会话文字保持可读。 |
| 4 | 网页 `/practice/speaking/ai` | 拒绝麦克风权限/浏览器不支持；尝试无效格式和超大音频 | `POST /api/speaking/transcribe` | 拒权时出现「无法使用麦克风或权限已拒绝；你仍可以直接输入英文。」；不支持格式 HTTP 415；超过 120 秒/8 MiB HTTP 413；文字输入仍可用。 |
| 5 | API 错误与重试 | 注入 DeepSeek 401/403/404/429/超时/断流，恢复后重试相同输入 | Chat `/v1/chat/completions`；ASR `/v1/tools/asr`；TTS `/v1/tools/tts` | 展示稳定中文错误，不含供应商原文/密钥；ASR/TTS API 返回安全脱敏 detail；失败后没有 Assistant/Feedback 伪记录，重试只保留一条 Learner Turn。 |
| 6 | 网页历史 `/practice/speaking/ai/history/:sessionNo` | 完成总结/评分后刷新历史 | `GET /api/speaking/sessions/{sessionNo}` | 已确认文字、总结、合规评分可回看；未保存音频；评分声明不评发音、不映射官方成绩。 |

**覆盖审计**：覆盖 `/practice/speaking/ai` 与两个历史路由；六个 API 路径（sessions、turns、summary、score、transcribe、tts）逐条核对；SpeakingSession/Turn/Feedback 状态及 Chat/ASR/TTS 错误分支；前端 start/stop/transcribe/send/finish/grade/speak/preference mutations。无新增业务页面。

## 场景 12：首页自律天数与排行榜卡片（TASK-EL-013 增补）

**测试准备**：运行 Playwright；使用 `lingualab_el_e2e` 专用数据库及演示学习者 `LRN-2026-0001 · 林小满`，卡片 API 在该用例中由受控响应提供。

| 步骤 | 端/页面 | 操作 | 接口/数据 | 断言 |
| --- | --- | --- | --- | --- |
| 1 | 网页 `/`，1440×900 | 打开首页并等待卡片加载 | `GET /api/engagement` 返回连续 4 天/累计 12 天；`GET /api/engagement/leaderboard?limit=3` 返回 3 名学习者和我的第 2 名 | 卡片在右侧，且上边框与「生词复习」入口上边框对齐；中文显示统计和排名，榜单含第一名林同学与完整榜单入口 |
| 2 | 网页 `/`，390×844 | 调整为窄屏，检查卡片边界 | 同上，响应由 Playwright 控制 | 紧凑卡片左右边界均在视口内；榜单入口仍可操作 |
| 3 | 网页 `/` → `/leaderboard` | 点击「查看完整排行榜」 | React Router 页面导航 | 显示完整页面标题「排行榜与自律」 |

**覆盖审计**：无新增 route/API/dataset/mutation；核对两个现有 GET 调用、摘要字段、排行榜前三名以及 `/leaderboard` 导航。截图：`web/e2e/screenshots/22-home-streak-leaderboard.png`、`web/e2e/screenshots/22-home-streak-leaderboard-mobile.png`。

## 回归命令与结果

## 全站主题偏好（CHG-2026-12-20-010）

0. 准备：启动网页并使用既有演示登录态；偏好键 `linguahub:theme`，无新增 API/数据库种子。

| 步骤 | 端/页面 | 操作 | 接口/数据 | 断言 |
| --- | --- | --- | --- | --- |
| 1 | 网页 `/` | 打开菜单并点击“夜间模式” | `localStorage.linguahub:theme=dark`；根节点 `data-theme=dark` | 页面背景为深色，中文控件可见 |
| 2 | 网页 `/` → `/me` | 点击“我的” | React Router；主题状态共享 | `/me` 显示且根节点仍为 `dark` |
| 3 | 网页 `/me` | 刷新，再点击“切换到浅色模式” | 读取并更新 `linguahub:theme` | 刷新后仍为夜间；切换后值为 `light` |

**覆盖审计**：无新增路由、API、dataset 或业务 mutation；主题 provider 单测覆盖初始化/切换/存储，E2E 覆盖页面跳转/刷新/复原和 390px 视口。Chromium 用例 `web/e2e/theme.spec.ts`；截图 `web/e2e/screenshots/23-night-mode-desktop.png`、`23-night-mode-mobile.png`。

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest      # 42 passed

cd ..\web
npm test                                   # 10 passed
npm run build                              # 通过
npm run e2e                                # 5 passed
```

截图目录：`web/e2e/screenshots/`（新增 `13-ai-speaking.png`、`14-ai-speaking-history.png`；目录还包含既有学习模块和登录实测截图）。
