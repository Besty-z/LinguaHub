# LinguaHub 网页端（TASK-EL-001）

## 快速开始

```bash
cd web
npm install
npm run dev
# 访问 http://localhost:5173
```

## 构建

```bash
npm run build       # 类型检查 + vite build
npm run preview     # 本地预览 dist/
```

## 测试

```bash
npm test            # 运行全部单元 + 集成（fixture）测试
npm run test:watch  # watch 模式
```

## 后端对接

默认使用 localStorage fixture（离线可用）。接入真实后端时：

```bash
cp .env.example .env
# 编辑 .env
VITE_API_BASE_URL=http://localhost:8000
```

> 后端契约见 [pmdocs/EL/adr/ADR-EL-001-tech-stack.md](./pmdocs/EL/adr/ADR-EL-001-tech-stack.md)。

## 目录结构

```
web/
├── src/
│   ├── i18n/           # 中文枚举映射（单一事实源）
│   ├── plans/          # 计划模块（types / mapper / api / context ...）
│   ├── components/     # 公共组件（Layout / Card）
│   └── pages/          # 4 个路由页面
└── ...
```

## 负责人 / 分支

- TASK-EL-001 负责人
- 工作分支：`task-001-web-shell`
