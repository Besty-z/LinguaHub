# CHANGELOG

## 2026-12-19

- docs(EL)：新增澄清、需求、本体、菜单页面、PRD 与任务文档（v0.1 草案）。
- feat(EL)：落地 TASK-EL-003 学习练习、资料与测评模块。
  - 后端：FastAPI + PostgreSQL 16 + Alembic，13 张业务表 + 编号序列表；资料、练习判分、听力问题句标记、词汇收藏/复习、错题重练、前后测分项成绩、学习进展与外部成绩接口。
  - 前端：听力逐句精听（逐句播放/原文/重听/问题句标记）、阅读、写作、口语、单词查询、生词复习、错题复习、资料目录与详情、前后测、学习进展、外部成绩页面。
  - 测试：后端 42 项（单元 + 真实 PostgreSQL 集成 + 迁移上下滚动），前端 10 项单元测试，Playwright 端到端实测并留截图。
  - 文档：`run.md`、`ADR-EL-002`、`4-checklist-EL.md`、`5-scenario-EL.md`、变更单 CHG-2026-12-19-001。
- 边界：演示数据为自编示例，听力音频为合成提示音；资料仅登记来源链接；口语/写作未接入自动评分。
- feat(EL)：集成 TASK-EL-002 后端计划 API，与学习模块共用 FastAPI、PostgreSQL 和 Alembic；新增每日学习分钟字段及计划活动/总览接口，前端路径和字段对齐 `/api/plans` 契约。
- fix(EL)：合并最新网页后端集成并修复运行问题；恢复 Bootstrap/Font Awesome 样式与 Playwright 依赖，修正 E2E Python 路径和 Vitest 测试范围。验证后端 55 项、前端 42 项、Chromium E2E 7 项及生产构建均通过（CHG-2026-12-19-003）。
