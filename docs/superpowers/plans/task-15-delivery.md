# Task 15 交付说明

## 部署配置

示例位于 `backend/docker-compose.prod.example.yml`、`frontend/Dockerfile` 和 `frontend/nginx/default.conf`。Nginx 以 HTTPS 提供前端静态资源，并在同一域名代理 `/api/`、`/health/`；80 端口重定向至 HTTPS。证书与私钥通过只读挂载提供。API、Worker 共用数据库、Redis 和上传卷；迁移在 API 启动前执行。

部署时设置：

| 配置 | 用途 |
| --- | --- |
| `POSTGRES_PASSWORD` | 专用 PostgreSQL 密码；URL 中的特殊字符需正确编码 |
| `JWT_SECRET` | 至少 32 字符的随机密钥 |
| `CORS_ORIGIN` | 实际站点 HTTPS origin，如 `https://example.com` |
| `TLS_CERT_PATH` | 宿主机证书链绝对路径 |
| `TLS_KEY_PATH` | 宿主机私钥绝对路径 |

在部署主机执行 `docker compose -f backend/docker-compose.prod.example.yml up -d --build`。部署后检查：

1. `https://<站点>/health/ready` 返回 200，首页和路由深链均可加载。
2. 游客可浏览课程，访问管理 API 返回 401；学员注册、登录、刷新页面后身份仍恢复，管理 API 返回 403。
3. 登录响应包含 `Secure`、`HttpOnly`、`SameSite` 的刷新 Cookie；刷新接口正常轮换 Cookie。
4. 管理员可读取管理看板，课程与活动操作正常；购买、考试、受保护媒体权限和 Worker 队列处理正常。
5. 以专用测试数据库与 Redis 执行前后端 E2E，避免测试重置实际业务数据。

## 当前验收记录（2026-12-09）

- 前端：52 个单测文件、196 个测试通过；类型检查、Lint、构建通过。源码及构建产物中未找到旧数据源开关或 Mock fallback。
- 后端：格式、Lint、类型检查、构建通过；针对管理模块修复后的健康存活测试通过。后端 E2E 命令通过，但 5 个需要专用环境的套件已跳过。
- 完整后端测试未通过：27 个用例失败，其中集成用例无法通过现有 PostgreSQL 凭据连接；管理模块的依赖注入错误已修复，尚待完整环境重跑。
- 前端 Playwright E2E 命令退出成功，但 5 个用例全部跳过：未提供 `E2E_DATABASE_URL` 和管理员测试账号。无专用数据库时不启动本地 WebServer。
- 实际部署地址：待提供。尚未在目标环境执行部署、HTTPS、`/health/ready`、Cookie 与 Worker 验收。
