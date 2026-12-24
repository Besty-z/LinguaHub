# AI 助手历史标题与搜索检查（CHG-20261223-003）

自动确认：用户已授权自动执行全过程。

## 五轮审查证据

1. 需求/文档：新增专项 0、1、1.1、1.2、2、3、4、5；主链追加入口名称与范围一致。标题从首条 learner 内容派生，未额外调用模型。
2. 模型/API/权限：无迁移；GET sessions 保持 JSON 数组兼容，每行增加 `display_title`、`preview`、`match_excerpt`。关键词查找 topic 或任一 SpeakingTurn 内容，SQL 首先约束 `learner_id`，通配符按字面转义，随后稳定排序/分页；不回传完整 search_text。详情继续 `_owned_session`。
3. 安全/质量：q 最大100、limit 1–100、offset 非负；不形成跨用户数据缓存；页面只将输入作为 GET 参数编码。派生文字经 React text renderer 输出，无 HTML 注入。
4. 测试/UI：后端单测/真实 PostgreSQL 集成覆盖 title、assistant preview、SSE正文匹配、无结果、搜索分页参数；Chromium 点击搜索/清空/匹配片段/详情/返回及既有记录，项目 CSS 桌面移动共用。截图：`web/e2e/screenshots/39-ai-history-search.png`。
5. 部署/回滚：本地 API health 200、web 5173 200；不新增 migration，不需 seed reset；lint/pytest、typecheck、Vitest、build 和专项 E2E 结果附后。未更改生产数据或部署。

## 逐项检查

- [x] 标题与聊天内容预览；旧会话动态兼容，无需回填。
- [x] 搜索对本人全部记录有效，结果分页；q 可直链分享给本人。
- [x] 用户隔离、字面通配符、输入长度、空结果和详情权限保留。
- [x] 前端 loading/error、清空、分页与返回搜索状态。
- [x] 全部项目内代码测试和构建通过；未运行全站回归的历史 7 个失败保持既有记录，不作为本任务通过或失败证据。

## 检查记录

结果：后端 Ruff 通过、pytest 174 通过；前端 73 通过、typecheck/build 通过；专项 Chromium 5/5 通过。搜索取匹配历史详情并返回搜索结果通过。
