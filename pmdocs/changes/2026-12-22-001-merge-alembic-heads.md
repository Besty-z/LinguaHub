# CHG-20261222-001：合并 Alembic 迁移 head

## 变更背景

情境闯关迁移 `d64a8b31` 原先只依赖微信身份迁移 `c53f9a20`，导致题目类型迁移 `d4f6b8c0e2a1` 与情境闯关形成两个 head。开发数据库当时停在 `a31c9e8b`，页面的 dashboard 请求因此因缺表返回 500。

## 七维影响评估

- 功能：仅汇合迁移分支，不改变闯关或题目类型功能。
- 数据：保留原数据并按迁移补齐表结构。
- API：无接口契约变化。
- 权限：无变化。
- UI：无变化。
- 进度：本地开发数据库已升级；当前 API 服务需要重新启动后验证。
- 已交付物：更新 Alembic 迁移声明和本变更记录。

## 实施与验证

`d64a8b31` 现同时依赖 `c53f9a20` 和 `d4f6b8c0e2a1`。在本地开发 PostgreSQL 上执行 `alembic upgrade head` 成功，当前版本为 `d64a8b31 (head) (mergepoint)`；已确认 `journey_runs`、`wechat_identities` 和 `exercise_questions.question_type` 均存在。迁移未重置数据库。HTTP dashboard 验证尚待后端服务启动（当前 127.0.0.1:8000 无监听）。
