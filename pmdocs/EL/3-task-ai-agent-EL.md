# AI 助手通用化开发任务（CHG-20261223-002）

自动确认：用户已授权自动执行全过程。类与路由边界见专项 1.1/1.2，产品行为见专项 2-prd。

## TASK-EL-AIA-001 对话语义和兼容

- [x] 目标/映射：REQ-EL-AIA-002–004、008；已有 `Learner/SpeakingSession/SpeakingTurn/SpeakingFeedback`、聊天路由。
- [x] 实现：加入 agent mode 和自然对话 prompt；新轮次不进翻译缓存；保留旧模式与会话接口兼容。
- [x] 单元：mode 验证、空白边界、prompt 约束/注入隔离、缓存不复用。
- [x] 集成：真实 PostgreSQL 创建通用会话与 agent turn 持久化、SSE 错误/模型未配置、旧历史读取。
- [x] 验收：pytest 对应 unit/integration；未引入表/迁移。

## TASK-EL-AIA-002 聊天与形象

- [x] 目标/映射：REQ-EL-AIA-001–007；React 路由与现有 `SpeakingSession` API。
- [x] 实现：AI 助手入口、交互聊天布局、历史/新聊天、建议提问、inline SVG 叶芽小树精灵、夜间与移动适配。
- [x] 单元：新会话重置、快捷草稿填充、agent payload 默认为通用值、头像标签可访问。
- [x] 集成：客户端按 agent 模式调用并逐段呈现 SSE；测试历史与会话启动交互。
- [x] 验收：Playwright 在 1440×900 / 375×812、light/dark 点击验证；图片截图归档。

## TASK-EL-AIA-003 历史和语音回归

- [x] 目标/映射：REQ-EL-AIA-005/006；历史列表/详情、ASR/TTS API。
- [x] 实现：历史中文命名及兼容旧考试记录；语音转写确认流程保留；清理历史页的考试/难度展示。
- [x] 自动化：历史会话名称/消息身份和旧摘要由 Chromium 覆盖，旧评分解析复用 SpeakingScoreCard 单测；空历史条件经代码审查，未声称有独立测试。
- [x] 集成：本人历史 API 和旧记录详情；SSE 请求继续以用户确认为输入。
- [x] 验收：Chromium 验证旧详情、历史列表、新会话、ASR 预览、拒权恢复。

## TASK-EL-AIA-004 文档与终验

- [x] 更新专项场景、清单、CHANGELOG、run.md 与 ADR；执行五轮审查并附代码/测试证据。
- [x] 执行验证并记录：后端 ruff/pytest；前端 test/typecheck/build；专项与全量 E2E；浏览器截图；本变更无新增迁移。
- [ ] 全局验收全绿与生产发布：全站 E2E 仍有 7 项未过、真实供应商语义与生产验证未执行，详见检查清单，不能标为已验收。

## CHG-20261223-003 聊天历史搜索任务

自动确认：用户已授权自动执行全过程。

实现与任务分层测试见 [专项开发任务](3-task-ai-history-EL.md)，测试结果与证据追加到 [`4-checklist-ai-history-EL.md`](4-checklist-ai-history-EL.md)。