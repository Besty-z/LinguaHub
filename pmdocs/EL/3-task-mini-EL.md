# 微信小程序开发任务

> 自动确认：用户已授权自动执行全过程。CHG-20261221-003。上游 mini 澄清、REQ、本体、页面、PRD 已按顺序自动确认。

后端 Python/FastAPI + PostgreSQL 保留；客户端原生 TypeScript/WXML/WXSS。运行方式见 run.md；ADR-EL-005。所有任务单人顺序执行，不修改无关工作。

| 编号/状态 | 目标/映射 | 类/页面 | 验收、测试、依赖 | 优先级/阶段 |
| --- | --- | --- | --- | --- |
| [x] TASK-EL-MINI-001 | 安全配置、HTTP/SSE、UTF-8、Markdown；REQ001/002/007/009 | ClientSession/GenerationState；全部页 | typecheck与当前21项Node测试通过；noImplicitThis=false为已记录技术限制；无依赖 | P0/基础 |
| [x] TASK-EL-MINI-002 | 账号与微信绑定；REQ002/003 | Learner/WechatIdentity；auth/profile | 真实 PostgreSQL 绑定/幂等/冲突/未绑定登录/配置缺失集成测试及迁移往返通过；真实微信握手属005待验；依赖001 | P0/认证 |
| [ ] TASK-EL-MINI-003 | 学习完整界面；REQ004/005/006 | 主本体业务类；home/plans/practice/vocabulary/resources/mistakes/assessment/progress/results/engagement | 各页请求与真实路由一致，单测控制器和表单边界；真实 API 共享数据；依赖001/002 | P0/学习 |
| [ ] TASK-EL-MINI-004 | AI 及音频；REQ007/008 | SpeakingSession/Turn/Feedback/WritingAiScoreRecord；speaking/practice | SSE/中断/重新评分单测；PCM→WAV 单测；录音确认、TTS 清理及历史；依赖001/003 | P0/AI |
| [ ] TASK-EL-MINI-005 | 验证与交付；全部 REQ | 全部类/页面 | 客户端 typecheck/build/test、后端 lint/pytest、网页回归；真实 API 集成不 mock DB；微信开发者工具与真机核心路径实测并截图；五轮审查和场景机械覆盖；依赖全部 | P0/验收 |
| [ ] TASK-EL-MINI-006 | 文档与部署；REQ009 | WechatIdentity；profile | 更新 run/ADR/CHANGELOG/主本体及页面，部署配置检查、备份回滚及健康检查；生产部署待授权 | P0/交付 |

测试层次：单元约70%（解析、验证、控制器与平台边界）；集成约20%（真实 PostgreSQL/API、迁移及微信外部服务 stub，禁止 mock DB）；端到端约10%（登录→计划→练习→复习→测评→AI历史，以及微信绑定/录音/音频）。微信后台及真机未执行则保持未勾选，不把模拟测试当实测。
