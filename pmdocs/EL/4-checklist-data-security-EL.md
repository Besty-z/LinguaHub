# 4-checklist 数据安全加固

- [x] A 默认密钥和生产环境配置
- [x] B 密码哈希、令牌签名、过期和重置 token
- [x] C 当前用户数据隔离
- [x] D CORS 和安全响应头
- [x] E 数据库凭据和端口暴露
- [x] F 测试与部署文档

## 检查记录
- 修复：生产认证密钥由固定值校验升级为固定值或长度不足均拒绝。
- 修复：增加 nosniff、DENY、Referrer-Policy、Permissions-Policy、生产 HSTS。
- 修复：收紧 CORS 方法和请求头。
- 修复：PostgreSQL 密码改为必填环境变量，端口仅绑定 127.0.0.1。
- 复核：密码 PBKDF2、重置 token hash、单次使用和 auth_version 失效机制已有测试覆盖。
