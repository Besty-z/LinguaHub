# AI 回答模式端到端场景
> 自动确认：用户已授权自动执行全过程；CHG-20261221-001

## 0 测试准备
- 环境：`run.md` 的 API/网页启动命令；测试数据库迁移至 `b42e7d19`。
- 账号：已登录学习者；另一个账号用于所有权边界。

## 场景 A：简洁翻译与复用
1. 【网页/AI 陪练】【操作】打开 `/practice/speaking/ai`，不改模式，输入“改革开放”并发送。【接口/数据】`POST /api/speaking/sessions`；随后 `POST /api/speaking/sessions/{session_no}/turns`，`response_mode=concise`。【断言】页面显示短译文，不出现学习讲解标题。
2. 【网页/AI 陪练】【操作】再次发送同一短语。【接口/数据】同一端点，未设置 `regenerate`。【断言】SSE `complete.result.cache_hit=true`，页面显示“已复用本人已有译文，未调用生成 API”。
3. 【网页/AI 陪练】【操作】点击“重新生成”。【接口/数据】同一端点，`regenerate=true`。【断言】SSE `cache_hit=false`，产生新的 assistant 轮次。

## 场景 B：学习讲解与中文辅助
1. 【网页/AI 陪练】【操作】切换“学习讲解”，保持“中文辅助”，输入英文表达并发送。【接口/数据】`response_mode=learning,chinese_help=true`。【断言】输出含 `### 对话回应`、`### 中文释义`、`### 表达建议`，流式显示。
2. 【网页/AI 陪练】【操作】点击“收起中文释义/展开中文释义”。【接口/数据】无网络请求，仅本地渲染。【断言】中文区域切换，API 调用次数不变。
3. 【网页/AI 陪练】【操作】关闭中文辅助后刷新页面。【接口/数据】账号偏好 localStorage。【断言】仍为学习讲解且中文辅助关闭，正文不输出中文释义。

## 场景 C：边界与失败
- 输入上下文句、邮箱、号码：`cache_key=null`，不能命中他人的短语缓存。
- 模型未配置且无缓存：`POST .../turns` 返回 503，“AI 口语服务尚未配置，请联系管理员”，数据库无成功 assistant/cache。
- 另一账号访问首账号 `SPS-...`：返回 404“口语练习记录不存在”。

## 附录：覆盖审计
- 路由：现有 AI 陪练和历史路由均覆盖；无新增路由。
- API：turns 的模式、中文辅助、重新生成、SSE 命中结果均覆盖。
- 数据：SpeakingTurn 的 `response_mode/chinese_help/cache_key/cache_hit` 均覆盖。
- 状态：模型调用成功/失败/复用/重新生成四类均覆盖。
