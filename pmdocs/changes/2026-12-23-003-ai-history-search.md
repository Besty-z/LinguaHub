# CHG-20261223-003 聊天历史标题与搜索

自动确认：用户已授权自动执行全过程。变更号 CHG-20261223-003。

用户决策：已授权自动全过程。七维影响：功能=具体标题/预览/全文搜索/分页；数据=仅投影无迁移；API=GET sessions增加q/limit/offset及摘要；权限=始终本人；UI=原历史列表和详情；进度=本轮网页完成；交付物=专项文档链、测试、run、ADR、CHANGELOG追加。兼容原数组响应及旧客户端。

专项 `1-req-ai-history-EL.md`、`1.1-onto-ai-history-EL.md`、`1.2-menupages-ai-history-EL.md`、`2-prd-ai-history-EL.md`、`3-task-ai-history-EL.md`、`4-checklist-ai-history-EL.md` 和 `5-scenario-ai-agent-EL.md` 已生成；根文档追加索引。后端 pytest 174 通过、前端 73 通过、typecheck/build 通过、AI 助手 Chromium 5/5 通过。搜索当前按字面关键字过滤本人全部记录，然后分页；每条显示标题、预览与命中片段。无数据库迁移。
