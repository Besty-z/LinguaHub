# 项目变更记录

## 2026-12-19

- 初始化 EL 项目文档链，完成目标澄清、需求、本体、菜单页面和 PRD 草案/确认。
- 启动 TASK-EL-002：建立 FastAPI/PostgreSQL 后端骨架、领域模型与 API 初版；同步 ADR-EL-001 和根目录运行说明。
- TASK-EL-002 本轮实现：FastAPI/OpenAPI、PostgreSQL ORM 模型、计划/活动/资料查询/词汇/错题/测评/成绩汇总 API 初版；独立开发库 migration upgrade/downgrade/upgrade 验证完成；单元与 PostgreSQL 集成测试 11 项通过，Ruff 检查通过。测试库使用独立端口 55433，开发库使用 55432。

