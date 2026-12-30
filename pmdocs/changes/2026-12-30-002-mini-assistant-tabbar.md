# CHG-20261230-002：小程序底部工具栏新增「AI 助手」

## 来源与决策

用户要求「把 AI 助手放在下面的工具栏里」。当前小程序底部 tabBar 只有「今日学习 / 学习计划 / 词汇复习 / 我的」四项，AI 助手仅能从首页「找到你的学习状态」卡片进入。

决策：把既有的 `pages/assistant/index` 登记为底部 tabBar 第 3 项（今日学习 → 学习计划 → AI 助手 → 词汇复习 → 我的，共 5 项，微信上限 5 项）。页面本身、接口与模型调用逻辑不变；首页入口保留。

## 七维影响评估

- 功能：底部工具栏可直接进入 AI 助手；原首页入口仍可用，改为 `wx.switchTab` 跳转（tab 页不能用 `wx.navigateTo`）。
- 数据：无数据库、种子、迁移变更。
- API：不变，仍使用 `/api/speaking/sessions*`。
- 权限：页面加载仍走 `enter()` 登录校验；无新增权限或授权项。
- UI：新增一个底部 tab 项（纯文字，与既有四项风格一致）；AI 助手页在 tab 页布局下正文、输入框与「发送」按钮均在 tabBar 上方完整可见（实测窗口高度 671 / 屏幕高度 844）。
- 进度：小程序 typecheck、24 项测试、开发构建通过；模拟器实测 tab 切换与首页卡片点击均正确落地。
- 已交付物：更新 `mini/src/app.json`、`mini/src/lib/page.ts`、`mini/tests/core.test.cjs`；同步本变更与 CHANGELOG。

## 验收

- [x] `mini/src/app.json` tabBar 为 5 项且含 `pages/assistant/index`。
- [x] `navigate('/pages/assistant/index')` 走 `wx.switchTab`，普通页面仍走 `wx.navigateTo`（`tests/core.test.cjs` 断言）。
- [x] `npm run typecheck` 与 `npm test` 通过（24/24）。
- [x] 微信开发者工具模拟器实测：底部工具栏显示「AI 助手」并在居中高亮；首页「AI 助手 ↗」卡片点击后落地 `pages/assistant/index`；页面滚动到底部时「发送」按钮完整可见、未被 tabBar 遮挡。
