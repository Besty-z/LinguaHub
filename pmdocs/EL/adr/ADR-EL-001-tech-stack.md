# ADR-EL-001: Web 技术栈与前后端契约

- **状态**: Accepted
- **日期**: 2026-12-19
- **负责人**: TASK-EL-001

## 背景

`LinguaHub` 仓库目前只有需求/本体文档（`pmdocs/EL/*.md`），没有既有代码。
三个子任务并行开发：

| 任务 | 目录 | 描述 |
| --- | --- | --- |
| TASK-EL-001 | `web/` | React 学习总览与学习计划 |
| TASK-EL-002 | `server/` | 后端 API 服务 |
| TASK-EL-003 | `learning/` | 学习内核与专项训练 |

三人间没有共享的现有实现，必须约定一组稳定的枚举、编号和 API 契约。

## 决策

### 前端技术栈

- React 18.3.1 + TypeScript 5.6.3（严格模式 + noUnusedLocals/noUnusedParameters）
- Vite 5.4.11（dev 端口 5173）
- React Router v6（BrowserRouter，Routes + Route，Outlet 布局嵌套）
- Tailwind CSS 3.4.15（brand 色：`brand-50/100/500/600/700`）
- lucide-react 0.460.0 图标（named import）
- Vitest 2.1.8 + jsdom + @testing-library/react 16.0.1 + jest-dom + user-event 14.5.2

### 公共组件共享约定

- `src/components/Layout.tsx`、`src/components/Card.tsx` 由 TASK-EL-001 维护
- TASK-EL-003 可以直接 import `@/components/Layout` / `@/components/Card` 复用，**不得修改**
- 样式约定（`.input` / `.btn-primary` / `.btn-ghost`）在 `src/index.css` 的 `@layer components` 中定义

### 枚举 code 契约（已同步给后端 TASK-EL-002）

| 枚举 | code | 说明 |
| --- | --- | --- |
| `ExamTrack` | `CET4` \| `CET6` \| `IELTS` | 大写 |
| `SkillType` | `LISTENING` \| `SPEAKING` \| `READING` \| `WRITING` \| `VOCABULARY` | 大写 |
| `PlanStatus` | `Draft` \| `Active` \| `Paused` \| `Completed` \| `Cancelled` | 首字母大写 |

> 公理 8：所有面向用户的枚举值必须通过 `i18n` 中文映射展示，不得直接显示 code。

### 考试量尺

- `CET4` / `CET6`：220 - 710，步长 1
- `IELTS`：0 - 9，步长 0.5

### 计划编号

- 格式：`PLN-{YYYY}-{4位序号}`，例如 `PLN-2026-0001`
- 前端 fixture 按本体规则生成
- 真实后端按同一规则 insert 后回写，前端只展示

### API 适配器策略（fixture 默认 + HTTP 可切换）

| 环境变量 | 实现 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` 为空 | `createFixtureApi()` | localStorage key = `linguahub:plans` |
| `VITE_API_BASE_URL` 有值 | `createHttpApi(url)` | fetch 真实后端 |

工厂函数 `getPlanApi()` 在 `import.meta.env.VITE_API_BASE_URL` 为空时走 fixture，否则走 HTTP。

### 真实后端契约

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/api/plans` | 列出全部计划 |
| GET | `/api/plans/:planNo` | 取单个计划（404 返回 null） |
| POST | `/api/plans` | 新建（后端生成 planNo/status/createdAt） |
| PATCH | `/api/plans/:planNo` | 局部更新（不存在返回 null） |
| GET | `/api/overview` | 学习总览（currentPlan / todayTasks / skillProgress / reviewCount） |

### 测试

- Vitest + jsdom + @testing-library/react
- fixture 模式下可跑全量测试，联调时 HTTP 模式需真实后端地址
- 本次交付文件包含 `mapper.test.ts`、`validation.test.ts`、`api.test.ts`（集成 fixture）

## 后果

### 正面

- 技术选型成熟、社区生态完善，三人可并行开发
- 枚举、编号、API 契约在 ADR 固化，后端/前端/学习内核共享一份事实源
- fixture 默认模式让前端可以独立开发和测试，不阻塞联调

### 负面

- 枚举 code 一旦发布不能轻易改动，前后端要保持同步
- fixture 实现和真实 HTTP 契约必须长期等价，需要在后端就绪后跑一次 e2e 对齐
- 公共组件 Layout/Card 被 TASK-EL-003 复用时，任何破坏性变更都需要先升级 TASK-EL-003
