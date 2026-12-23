# 知序课堂后端

NestJS、PostgreSQL、Redis 和本地上传卷组成的在线教育 API。项目使用 Node.js 26.15.1。金额以整数分保存，时间以 UTC 返回。

## 本地启动

1. 复制 `.env.example` 为 `.env`，设置 `DATABASE_URL`、`REDIS_URL`、`JWT_SECRET` 和 `UPLOAD_ROOT`。在 Codex 的 PowerShell 命令环境先把 `D:\nvm\v26.15.1` 加入 `PATH`。
2. 启动依赖：`docker compose up -d postgres redis`。
3. 执行 `npm ci`、`npm run prisma:generate`、`npm run migrate:deploy`、`npm run seed:demo`。
4. 分别运行 `npm run start:dev` 和 `npm run start:worker`。API 默认监听 3000；`GET /health/live` 和 `GET /health/ready` 用于探针。开发环境 Swagger 位于 `/api/docs`。

演示账号：`student@demo.example`、`student2@demo.example` 和 `admin@demo.example`，密码均为 `Demo1234`。演示种子包含草稿、已发布、已下架课程，优惠券、拼团、秒杀、考试、帖子、屏蔽词与受保护音频。种子中的 UUID 固定，活动时间相对运行时刻设置。已有业务数据时种子拒绝写入。仅非生产环境可显式运行 `npm run seed:demo -- --reset`，它会清空业务表，请只在可丢弃的演示数据库使用。

## 验证

跨领域 E2E 需要**单独的、已迁移的测试数据库和 Redis 实例**，绝不能指向开发或生产服务，因为测试会重置业务表与测试 Redis。设置 `E2E_DATABASE_URL` 和相同的 `TEST_DATABASE_URL`，将 `REDIS_URL` 与 `E2E_REDIS_URL` 指向同一个专用测试 Redis，并设置测试专用 `UPLOAD_ROOT`，然后执行 `npm run test:e2e`。完整检查：

```text
npm run format:check
npm run lint
npm run typecheck
npm test -- --runInBand
npm run test:e2e
npm run build
```

## 本机 Docker 启动

本机编排使用 HTTP `http://localhost:8080`，适合开发和演示。先启动 Docker Desktop，再在 `backend` 目录下运行：

```powershell
Copy-Item .env.docker.local.example .env.docker.local
# 编辑 .env.docker.local，设置 URL 安全的 POSTGRES_PASSWORD 和至少 32 字符的 JWT_SECRET
docker compose --env-file .env.docker.local -f docker-compose.local.yml up -d --build
docker compose --env-file .env.docker.local -f docker-compose.local.yml --profile demo run --rm seed
```

首次启动的演示数据初始化只运行一次；已有业务数据时，种子程序会拒绝写入。访问 `http://localhost:8080`，用 `http://localhost:8080/health/ready` 检查 API。演示账号见上文。查看状态和停止服务：

```powershell
docker compose --env-file .env.docker.local -f docker-compose.local.yml ps
docker compose --env-file .env.docker.local -f docker-compose.local.yml down
```

PostgreSQL、Redis 和上传文件保存在 Docker 命名卷中；`down` 不删除数据。`docker-compose.local.yml` 只对外开放 8080 端口。

### 前端开发热更新

上述 Nginx 容器提供的是构建后的静态文件。需要保存前端代码后立即看到变化时，在 `backend` 目录运行：

```powershell
docker compose --env-file .env.docker.local -f docker-compose.local.yml stop nginx
docker compose --env-file .env.docker.local -f docker-compose.local.yml -f docker-compose.dev.yml up -d frontend-dev
```

访问 `http://localhost:8080`。`frontend-dev` 将本地 `frontend` 目录挂载到容器中，通过 Vite 提供页面并将 `/api` 代理到 Docker 中的 API；Windows 文件挂载使用轮询检测修改。首次启动会执行 `npm ci`，可能需要等待依赖安装完成。查看启动日志：

```powershell
docker compose --env-file .env.docker.local -f docker-compose.local.yml -f docker-compose.dev.yml logs -f frontend-dev
```

切回静态 Nginx 页面时，先停止开发容器，再重新构建前端镜像：

```powershell
docker compose --env-file .env.docker.local -f docker-compose.local.yml -f docker-compose.dev.yml stop frontend-dev
docker compose --env-file .env.docker.local -f docker-compose.local.yml up -d --build nginx
```

## 生产示例

`docker-compose.prod.example.yml` 展示 PostgreSQL、Redis、一次性迁移容器、API、Worker 和同源 HTTPS 前端。设置 `POSTGRES_PASSWORD`、`JWT_SECRET`（至少 32 字符）、`CORS_ORIGIN`（实际 HTTPS 站点地址）、`TLS_CERT_PATH`（证书链绝对路径）及 `TLS_KEY_PATH`（私钥绝对路径）后运行 `docker compose -f docker-compose.prod.example.yml up -d --build`。80 端口重定向到 HTTPS，443 端口提供前端静态资源，并将 `/api/` 与 `/health/` 代理到 API。API 和 Worker 使用同一运行镜像；上传卷同时挂载给两者，Nginx 只读挂载。`/internal-uploads/` 是 Nginx 内部路径，外部不能直接访问。音频需通过带学员访问令牌的章节媒体端点取得。上线验收和环境记录见 [Task 15 交付说明](../docs/superpowers/plans/task-15-delivery.md)。

部署前请参阅 [备份与恢复](docs/operations/backup-restore.md) 和 [运行手册](docs/operations/runbook.md)。
