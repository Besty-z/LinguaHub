# CHG-20261226-001：小程序开发环境访问本地 API

## 来源与决策

当前用户要求参考 `E:/githubProject/campus-repair-system/miniprogram/` 中已正常启动的小程序。该项目的 `project.config.json` 与 `project.private.config.json` 都使用 `setting.urlCheck: false` 连接 `http://localhost:8080`。EnglishLearn 先前只修改了主配置，但开发者工具的私有配置仍覆盖为 `true`，继续拦截 `http://127.0.0.1:8000`。

决策：只允许本地开发构建关闭开发者工具的合法域名校验；正式构建强制开启 `urlCheck` 并保留 HTTPS 与真实 AppID 门禁。此变更不修改微信后台域名、服务端认证、生产 API 或真机安全配置。

## 七维影响评估

- 功能：开发模拟器可向本地 API 发请求；其它功能不变。
- 数据：无数据库、种子、记录或迁移变更。
- API：请求端点和数据契约不变，仅改变开发者工具本地域名检查行为。
- 权限：不改变应用身份、用户授权或服务端认证；生产构建仍启用合法域名校验。
- UI：无页面或样式变更。
- 进度：小程序 typecheck 和 22 项 Node 测试通过；开发者工具重新编译后的实际 API 请求待实测。
- 已交付物：更新 `mini/project.config.json`、`mini/scripts/build.mjs`、构建断言、`run.md` 与 CHANGELOG；不改变生产部署状态。

## 验收

- [x] 开发构建主配置与私有配置都生成 `urlCheck: false`。
- [x] 正式构建主配置与私有配置都生成 `urlCheck: true`，原 HTTPS/真实 AppID 校验仍通过。
- [x] `npm run typecheck` 与 `npm test` 通过（22/22）。
- [ ] 微信开发者工具重新编译后，模拟器登录与首页 API 请求通过；真机继续要求合法 HTTPS 域名。
