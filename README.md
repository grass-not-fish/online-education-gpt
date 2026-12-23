# 知序课堂

知序课堂是一个前后端分离的在线教育项目，包含课程与学习、订单与模拟支付、拼团与秒杀、优惠券、考试、社区、学员中心和管理后台。前端通过 `/api` 调用后端；支付仅在应用内模拟，不连接真实支付渠道。

## 技术栈

| 部分 | 技术 |
| --- | --- |
| 前端 | Vue 3、TypeScript、Vite、Vue Router、Pinia、Element Plus、Tiptap |
| 后端 | NestJS、Fastify、Prisma、PostgreSQL、Redis、BullMQ |
| 测试 | Vitest、Vue Test Utils、Playwright、Jest |
| 部署 | Docker Compose、Nginx |

## 快速启动：Docker

需要 Docker Desktop 或兼容的 Docker Compose。在仓库根目录执行：

```powershell
cd backend
Copy-Item .env.docker.local.example .env.docker.local
```

编辑 `backend/.env.docker.local`，设置 URL 安全的 `POSTGRES_PASSWORD` 和至少 32 字符的 `JWT_SECRET`，然后运行：

```powershell
docker compose --env-file .env.docker.local -f docker-compose.local.yml up -d --build
docker compose --env-file .env.docker.local -f docker-compose.local.yml --profile demo run --rm seed
```

打开 <http://localhost:8080>。API 就绪探针位于 <http://localhost:8080/health/ready>。演示种子仅需在空数据库运行一次；已有业务数据时会拒绝写入。

| 身份 | 邮箱 | 密码 |
| --- | --- | --- |
| 学员 | `student@demo.example`、`student2@demo.example` | `Demo1234` |
| 管理员 | `admin@demo.example` | `Demo1234` |

停止服务：

```powershell
docker compose --env-file .env.docker.local -f docker-compose.local.yml down
```

PostgreSQL、Redis 和上传文件使用 Docker 命名卷；上述 `down` 命令不会删除这些数据。容器内前端热更新与生产部署方式见[后端说明](backend/README.md)。

## 源码开发

需要 Node.js 26.15.1、npm、PostgreSQL 和 Redis。以下命令以 PowerShell 为例；在 Codex 的 PowerShell 环境中运行 Node 命令前，按[后端开发说明](backend/AGENTS.md)配置 Node 路径。

先在 `backend` 目录准备环境变量。`backend/.env.example` 中的数据库连接示例与 Docker Compose 默认账号不同；如果使用下方 Compose 启动数据库，应将 `DATABASE_URL` 改为 `postgresql://education:education@localhost:5432/online_education?schema=public`。

```powershell
cd backend
Copy-Item .env.example .env
# 编辑 .env：设置 DATABASE_URL、REDIS_URL、JWT_SECRET、UPLOAD_ROOT
docker compose up -d postgres redis
npm ci
npm run prisma:generate
npm run migrate:deploy
npm run seed:demo
```

分别在两个终端运行 API 和后台任务 Worker：

```powershell
cd backend
npm run start:dev
```

```powershell
cd backend
npm run start:worker
```

再启动前端：

```powershell
cd frontend
npm ci
npm run dev
```

前端默认位于 <http://localhost:5173>，API 默认监听 `3000` 端口。Vite 将 `/api` 请求代理至 `http://127.0.0.1:3000`；后端地址不同时，设置 `VITE_API_PROXY_TARGET`。开发环境的 Swagger 文档位于 <http://localhost:3000/api/docs>。

## 项目结构

```text
frontend/    Vue 页面、组件、状态、API 客户端和前端测试
backend/     NestJS API、Worker、Prisma 迁移与后端测试
docs/        前后端联调、实施与交付文档
```

前端页面与目录说明见[前端 README](frontend/README.md)，后端环境变量、部署和运维说明见[后端 README](backend/README.md)。API 契约和联调约定见[联调文档](docs/operations/frontend-api-integration.md)，接口定义见 [OpenAPI 文件](backend/openapi.json)。

## 验证

在各自目录运行检查命令：

```text
frontend: npm run typecheck | npm run lint | npm run test | npm run build
backend:  npm run format:check | npm run lint | npm run typecheck | npm test -- --runInBand | npm run build
```

前端端到端测试使用 `npm run test:e2e`，后端端到端测试也使用 `npm run test:e2e`。两者需要按各自 README 配置独立测试环境；后端测试会重置测试数据库和 Redis，不能指向开发或生产实例。

## 许可证

见 [LICENSE](LICENSE)。
