# ADR-EL-001：网页优先后端技术栈

> 状态：已采用
> 日期：2026-12-19
> 负责人：TASK-EL-001（网页）、TASK-EL-002（后端）、TASK-EL-003（学习模块）

## 背景

EL 第一阶段先实现网页端，产品计划后续支持手机应用；网页和应用需要复用学习计划、资料、练习与成绩数据。项目仓库起初没有既有代码或技术栈。

## 决策

### 技术栈选型

- 前端采用 React 18.3.1 + TypeScript 5.6.3（严格模式）+ Vite 5.4.11。
- 后端采用 Python 3.12 + FastAPI（自动生成 OpenAPI）。
- 数据库采用 PostgreSQL 16+，开发与集成测试通过 Docker Compose 启动两个隔离数据库。
- API 以 REST/OpenAPI 作为网页与后续手机应用的共享接口契约。
- Python 包统一从阿里云 PyPI 镜像安装。

### 前端框架约定

- React Router v6（BrowserRouter，Routes + Route，Outlet 布局嵌套）。
- Tailwind CSS 3.4.15（brand 色：`brand-50/100/500/600/700`）。
- UI 基础组件采用 shadcn/ui 的源码组件模式：组件维护于 `web/src/components/ui/`，使用 Tailwind CSS v3 与现有 brand 色；Radix UI 负责可访问交互原语，继续使用现有 `lucide-react`。
- shadcn/ui 接入不自动移除 Bootstrap；新组件不得复用 Bootstrap 专属 class，组件试点必须浏览器回归检查全局 CSS 交互。
- `tailwind-merge` 使用 v2（兼容 Tailwind CSS 3），React/Vite/TypeScript/Tailwind 主版本保持项目锁定版本；运行 shadcn CLI 前需检查其对现有配置的变更，不接受覆盖式初始化。
- lucide-react 0.460.0 图标（named import）。
- Vitest 2.1.8 + jsdom + @testing-library/react 做单元测试。
- 公共组件 `src/components/Layout.tsx`、`src/components/Card.tsx` 由 TASK-EL-001 维护；TASK-EL-003 可以 import 复用，不得修改。
- 样式约定（`.input` / `.btn-primary` / `.btn-ghost`）在 `src/index.css` 的 `@layer components` 中定义。

### 枚举 code 契约（前后端共享）

| 枚举 | code | 说明 |
| --- | --- | --- |
| `ExamTrack` | `CET4` \| `CET6` \| `IELTS` | 大写 |
| `SkillType` | `LISTENING` \| `SPEAKING` \| `READING` \| `WRITING` \| `VOCABULARY` | 大写 |
| `PlanStatus` | `Draft` \| `Active` \| `Paused` \| `Completed` \| `Cancelled` | 首字母大写 |

> 所有面向用户的枚举值必须通过 `i18n` 中文映射展示，不得直接显示 code。

### 考试量尺

- `CET4` / `CET6`：220 - 710，步长 1
- `IELTS`：0 - 9，步长 0.5

### 计划编号

- 格式：`PLN-{YYYY}-{4位序号}`，例如 `PLN-2026-0001`
- 后端按本体规则 insert 后回写；前端 fixture 按同一规则生成用于离线开发

### 计划 API 契约（TASK-EL-002 实现基线）

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/api/plans` | 列出全部计划 |
| GET | `/api/plans/:planNo` | 取单个计划（404 返回 null） |
| POST | `/api/plans` | 新建（后端生成 planNo/status/createdAt） |
| PATCH | `/api/plans/:planNo` | 局部更新（不存在返回 null） |
| GET | `/api/overview` | 学习总览（currentPlan / todayTasks / skillProgress / reviewCount） |

### 前端适配器策略（fixture 默认 + HTTP 可切换）

| 环境变量 | 实现 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` 为空 | `createFixtureApi()` | localStorage key = `linguahub:plans` |
| `VITE_API_BASE_URL` 有值 | `createHttpApi(url)` | fetch 真实后端 |

工厂函数 `getPlanApi()` 在 `import.meta.env.VITE_API_BASE_URL` 为空时走 fixture，否则走 HTTP。

## 原因

- REST API 可被网页与后续手机应用复用。
- FastAPI 自动生成 OpenAPI，便于三条开发线并行对齐接口。
- Python 便于后续扩展学习测评与内容处理能力。
- PostgreSQL 支持关系约束、JSONB 题目内容及可靠的迁移管理。
- fixture 默认模式让前端可以独立开发和测试，不阻塞联调。

## 后果

### 正面

- 技术选型成熟、社区生态完善，三人可并行开发。
- 枚举、编号、API 契约在 ADR 固化，后端/前端/学习内核共享一份事实源。
- fixture 默认模式让前端可以独立开发和测试，不阻塞联调。

### 负面

- 前后端分目录维护，统一契约需要由后端负责人及时更新。
- 运行环境需要 Python 3.12、Node.js 和 Docker。
- 当前未实现登录认证；开发身份头仅限本地开发，生产环境个人数据接口保持关闭，认证方案需后续决策。
- 枚举 code 一旦发布不能轻易改动，前后端要保持同步。
- fixture 实现和真实 HTTP 契约必须长期等价，需要在后端就绪后跑一次 e2e 对齐。
- 公共组件 Layout/Card 被 TASK-EL-003 复用时，任何破坏性变更都需要先升级 TASK-EL-003。
