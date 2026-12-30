# CHG-20261230-003：小程序错题复习与学习资料拆分线上/线下

## 来源与决策

用户要求「错题复习和学习资料分为线上和线下的，线下的可以拍照或传文件」。网页端两个模块此前已实现 `source=online|offline` 分组与文件上传，小程序端缺失：错题页把线上/线下混在一个列表里且只能拍照，资料页只有线上目录。

决策（用户确认）：只改小程序端；线下错题支持拍照、相册、文件夹三种来源，缺省沿用现有「个人上传」接口；线下资料需要新建上传、查看附件、编辑、删除、置顶五项能力。

## 七维影响评估

- 功能：
  - 错题复习新增「线上错题 / 线下错题」分段；线下页签提供「记录线下错题」，附件支持拍照、相册、文件夹（图片或 PDF），列表与详情区分「查看照片 / 打开附件」；作答历史仅对线上保留。
  - 学习资料新增「线上资料 / 线下资料」分段；线下页签支持上传（拍照、相册、文件夹）、查看附件（图片预览 / PDF 内置文档查看器）、编辑标题与分类备注、删除、置顶。
- 数据：无新增表或字段。错题附件仍复用 `mistake_records.photo_url`；线下资料复用既有 `resources` 线下字段（`file_url`/`file_name`/`file_kind` 等），无迁移。
- API：
  - `POST /api/mistakes/offline/photo` 扩展为接受 PDF，白名单与资料接口对齐，单文件上限由 5MB 调整为 10MB，错误文案改为「附件」口径。
  - `POST /api/resources/{resource_no}` 新增 PATCH 的 POST 别名（小程序 `wx.request` 不支持 PATCH）。发现该缺口前，小程序置顶/编辑返回 405。
  - 其余接口契约不变；`GET /api/resources?source=offline`、`GET /api/mistakes?source=…` 复用现有实现。
- 权限：线下数据仍按学习者归属校验（越权一律 404）；附件地址必须是站内 `/media/` 前缀；线上条目的置顶/删除/编辑仍被拒绝。
- UI：新增中文分段控件、三入口上传按钮、附件名称与类型文案；修正线下资料详情渲染 `null · 未分类` 的问题（后端 format 已是中文，前端不再二次查表）。
- 进度：小程序 typecheck、25 项测试、开发构建 15 页通过；后端 pytest 22 项通过。
- 已交付物：`mini/src/app.json` 无关；改动 `mini/src/pages/mistakes/*`、`mini/src/pages/resources/*`、`mini/src/lib/attachment.ts`、`mini/src/types.ts`、`mini/tests/core.test.cjs`、`backend/app/routers/mistakes.py`、`backend/app/routers/resources.py`、`backend/tests/integration/test_mistakes.py`、`backend/tests/integration/test_resources.py`。

## 实测记录（微信开发者工具模拟器 + 真实接口）

- 上传接口：错题图片（.png）、错题 PDF（.pdf）、资料 PDF（.pdf）均返回站内地址；线下错题与线下资料创建成功。
- 错题页：线上/线下分段切换正常，线下显示 2 条（照片/PDF 各一条），按钮分别为「查看照片」「打开附件」，无「作答历史」页签；「记录线下错题」表单展示拍照/相册/文件夹三入口。
- 资料页：线上列表与筛选未受影响；线下列表显示 `RES-2026-0015 · 个人上传 · PDF 文档`，操作为查看详情/打开 PDF/编辑/置顶/删除；详情展示「类型：线下资料」「附件：PDF 文档」，不再出现 `null`。
- 编辑保存后列表刷新为新备注；置顶后出现「已置顶」徽标且按钮变为「取消置顶」。
- 修复的两个实现缺陷：
  1. 置顶/编辑返回 405 → 补 `POST /api/resources/{no}` 别名（沿用错题路由的既有做法）。
  2. 保存后列表不刷新 → `work()` 执行期间 `busy=true`，嵌套调用 `load()` 会被直接跳过；抽出 `fetchList()` 供 `save/togglePin/remove` 直接调用。

## 验收

- [x] 两个页面均提供线上/线下分段，且线下列表只含本人数据。
- [x] 线下错题支持拍照、相册、文件夹（图片/PDF，≤10MB）；线下资料同样三入口。
- [x] 线下资料支持新建、查看附件、编辑、删除、置顶。
- [x] 小程序 `npm run typecheck`、`npm test`（25 项）通过；后端全量 `pytest`（200 项）与相关子集（22 项）通过。
- [x] 模拟器实测上述交互，控制台无报错。
- [x] 后端 ruff 静态检查：按用户决定本轮跳过（venv 未安装 ruff）。
- [x] 验证用演示数据（MIS-2026-0009、MIS-2026-0010、RES-2026-0015 及 3 个 media 附件）经用户确认保留，作为线下分组的演示数据。
- [ ] 真机验收（拍照、`wx.openDocument` 打开 PDF、聊天文件选择）待有合法 HTTPS 域名与真机时补测。
