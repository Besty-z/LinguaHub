# 5-scenario 数据安全场景

## 0 测试准备
- 开发：`APP_ENVIRONMENT=development`；生产：`APP_ENVIRONMENT=production`。

## 场景 1：认证配置
【API/登录】【生产使用默认或少于 32 字符 AUTH_SECRET 请求登录】【POST /api/auth/login】【断言 503，提示生产环境尚未配置认证密钥】

## 场景 2：安全响应头
【API/健康检查】【GET /api/health】【GET /api/health】【断言包含 X-Content-Type-Options、X-Frame-Options；生产包含 Strict-Transport-Security】

## 场景 3：用户隔离
【API/学习数据】【使用用户 A token 请求用户 B 业务编号】【对应业务接口】【断言 404 或 403，不返回 B 数据】
