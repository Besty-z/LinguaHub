# CHG-20261219-006：评估并接入 shadcn/ui

> 状态：已实施并完成前端验证。
> 来源：用户确认采用 Tailwind CSS + shadcn/ui 方向。

## 目标

在不更换 React 18.3.1、TypeScript 5.6.3（strict）、Vite 5.4.11 和 Tailwind CSS 3.4.15 的前提下，引入可维护、中文化、适合学习产品的基础 UI 组件。首轮只搭建基础组件与主题，不重做所有页面。

## 建议决策

- 使用 shadcn/ui 的 React + Tailwind 组件方案，按需将组件源码加入 `web/src/components/ui/`；不把它视为运行时完整 UI 框架。
- 保持现有 `lucide-react` 作为图标来源，避免重复安装图标集。
- 延续项目 brand 色、圆角与中文展示规则；通过 CSS 变量/主题令牌映射现有颜色，不改变业务文案与 API。
- 首批只引入 Button、Input、Label、Textarea、Select、Card、Badge、Alert、Skeleton、Dialog 等基础组件；页面迁移单独排任务并逐页验收。

## 七维影响评估

- 功能：不增加业务能力；后续页面可复用一致的控件和反馈状态。
- 数据：无数据库或持久化格式变更。
- API：无接口变更。
- 权限：无权限边界变更；现有登录及账号流程保持不变。
- UI：新增组件源码、主题 token 和 shadcn 配置；后续渐进替换重复控件。项目当前同时全局导入 Bootstrap 5 与 Tailwind，需首阶段明确 CSS 冲突处理与样式加载顺序；不在本提案中直接移除 Bootstrap。
- 进度：配置/依赖接入后运行 typecheck、build、Vitest；UI 组件和页面实际采用时还需 Playwright 浏览器点击验证并保存截图。
- 已交付物：若实施，将更新 `package.json`/锁文件、Vite/TS/Tailwind/CSS 配置、组件源码、`run.md`、ADR、任务文档、检查清单、场景文档及 CHANGELOG。

## 兼容与技术注意项

- 项目已有 Tailwind 3.4.15、Vite 5.4.11、`@/* -> src/*` 路径别名及 PostCSS 配置，具备采用 shadcn/ui Tailwind 方案的基础。
- 采用前需在实施时按 shadcn/ui 官方 Vite 指引核验 CLI 对现有配置的改动，并锁定适配 React 18 的组件依赖版本；不升级 React、Vite、TypeScript 或 Tailwind 大版本。
- 组件的 Radix 原语依赖按实际选择安装；通用 class helper（如 `clsx`、`tailwind-merge`、`class-variance-authority`）只在 CLI/组件实际要求时添加。
- `web/src/main.tsx` 目前导入 Bootstrap CSS、Font Awesome、Tailwind 和自定义 `styles.css`；需用浏览器实测确保 Bootstrap 重置规则不会覆盖新增组件。首阶段以局部组件使用和 CSS 作用域控制为界。
- GitHub CLI 已安装但尚未认证；本次提案不依赖 GitHub 搜索，实施前可通过官方文档/包元数据验证版本兼容性。

## 范围边界

本次方案不包含全站视觉重设计、Bootstrap 移除、路由/业务逻辑改造、React/Vite/Tailwind 升级、新增页面或后端变更。若未来决定清除 Bootstrap，需独立评估并记录影响。

## 建议实施任务（待方案确认后写入 3-task）

- TASK-EL-UI-001：核对 shadcn/ui 官方 Vite 安装流程和依赖兼容矩阵；配置组件目录、路径别名核验、主题 token 与 `cn` helper。验收：锁定兼容依赖，strict typecheck/build 通过，原有测试通过。
- TASK-EL-UI-002：添加第一批基础 UI 组件（Button、Input、Label、Textarea、Select、Card、Badge、Alert、Skeleton、Dialog），保留现有业务 `Card` 契约并区分命名/迁移策略。验收：单元测试覆盖变体、禁用/错误态及可访问名称；与真实 DOM/CSS 一起运行。
- TASK-EL-UI-003：在一个低风险表单/反馈区域做试点迁移（建议计划表单），不改变 API 或校验语义。验收：现有功能回归、中文可见标签、桌面/窄屏浏览器操作通过并留截图。
- 测试分布：单元测试覆盖组件变体与状态；集成测试覆盖真实表单提交/校验行为（不 mock 数据库问题不适用前端）；E2E/手工覆盖登录后计划表单操作和关键反馈。

## 确认点

- 用户确认：按上述边界实施，先接入基础组件并只迁移一个计划表单试点；暂不移除 Bootstrap，也不做全站换肤。
- 用户确认：方案与 TASK-EL-009 均已确认。
- 实施结果：按官方 Vite 文档“现有项目手动配置”路径接入；安装 Radix dialog/label/select/slot、`class-variance-authority`、`clsx`、`tailwind-merge@2.6.2`，新增 `cn()`、基础组件与 Vite `@` alias；未升级 React/Vite/TypeScript/Tailwind，Bootstrap 保留。
- 试点结果：`PlanForm` 改用 Button/Input/Label，保留校验、payload 和中文提示，并补齐输入标签/错误关联；新增组件单测与 Playwright 创建计划/校验路径。
- 验证证据：`npm run build` 通过；`npm test` 47 项通过；`E2E_SKIP_SEED=1 npm run e2e -- --grep "计划表单使用基础 UI 组件"` 1 项通过；窄屏截图 `web/e2e/screenshots/17-plan-form-mobile.png`。
- 后续边界：Bootstrap 未移除；未迁移其他页面。完整 E2E 套件和后端集成未作为本次 UI 试点的验收范围。
- 兼容性初核：项目已有 Vite/Tailwind v3/React 18 配置基础；npm registry 元数据显示 `@radix-ui/react-slot`、`class-variance-authority`、`tailwind-merge` 均接受 React 18 peer range。GitHub CLI 未认证，未运行 GitHub 搜索；实施前仍需核对 shadcn/ui 官方 Vite/Tailwind v3 指引及实际安装树。
