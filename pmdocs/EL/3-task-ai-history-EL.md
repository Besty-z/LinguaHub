# 开发任务

自动确认：用户已授权自动执行全过程。变更号 CHG-20261223-003。

- [x] TASK-EL-AIH-001 P0：API派生标题/预览、本人全文搜索、分页；类 Learner/SpeakingSession/SpeakingTurn；映射REQ-001/002/004；真实PostgreSQL集成验证隔离、消息正文搜索、无结果与旧记录。
- [x] TASK-EL-AIH-002 P0：历史列表标题/预览、搜索表单、命中片段、空态、翻页及返回；映射REQ-001–004；Chromium实点搜索、清空、详情回看和返回。
- [x] TASK-EL-AIH-003 P1：lint/typecheck/build、前后端测试、五轮审查；同步run/ADR/CHANGELOG和端到端场景；证据见4-checklist。

验证：后端 Ruff 通过、174 tests；前端 Vitest 73、typecheck/build；Chromium AI 专项5/5。生产部署没有在此任务范围执行。
