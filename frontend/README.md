# 知序课堂前端

知序课堂是基于 Vue 3、TypeScript 和 Vite 的在线教育前端，包含公开课程页面、学员中心和管理后台。当前代码通过 `/api` 请求后端；仓库中的早期“一期纯前端演示”设计文档描述的是历史阶段，不能作为当前运行方式。支付流程调用后端的模拟支付接口，不接入真实支付渠道。

## 技术栈

- Vue 3、Vue Router、Pinia、TypeScript、Vite
- Element Plus、SCSS、Tiptap 富文本编辑器
- Axios（接口请求）、Vitest + Vue Test Utils（单元与组件测试）、Playwright（端到端测试）

## 本地运行

建议使用 Node.js 26（与项目 Docker 构建镜像一致）和 npm。先按照 [后端 README](../backend/README.md) 启动 API 及其依赖，再从仓库根目录运行：

```bash
cd frontend
npm ci
npm run dev
```

Vite 默认在 `http://localhost:5173` 提供页面。前端请求统一使用 `/api` 前缀，开发服务器默认将其代理到 `http://127.0.0.1:3000`。如果后端不在该地址，启动前设置 `VITE_API_PROXY_TARGET`，例如 PowerShell：

```powershell
$env:VITE_API_PROXY_TARGET = 'http://127.0.0.1:3001'
npm run dev
```

未启动后端时，页面可以加载，但需要接口数据的功能无法正常使用。后端演示种子账号和初始化步骤见[后端 README](../backend/README.md)。

## 页面与功能

| 区域 | 主要入口 | 功能 |
| --- | --- | --- |
| 用户端 | `/`、`/courses`、`/group-buys`、`/seckills`、`/exams`、`/community` | 浏览课程与活动、购买和模拟支付、学习章节、考试、社区互动 |
| 用户中心 | `/user` | 学习与购买记录、考试记录、帖子、优惠券、收藏、资料与密码管理 |
| 管理端 | `/admin` | 课程与章节、拼团、秒杀、题库、考试、优惠券、社区屏蔽词管理 |
| 认证页 | `/login`、`/register`、`/admin/login` | 登录、注册及角色入口 |

用户中心、购买、学习和考试作答等页面需要学员登录；管理端需要管理员身份。路由守卫在访问受保护页面时恢复会话、检查角色，并将未登录用户引导至登录页。具体路由以 [`src/router/routes.ts`](src/router/routes.ts) 为准。

## 常用命令

```bash
npm run dev         # 开发服务器
npm run typecheck   # TypeScript / Vue 类型检查
npm run lint        # ESLint
npm run test        # Vitest 单元与组件测试
npm run test:e2e    # Playwright 端到端测试
npm run build       # 类型检查并构建到 dist/
```

`npm run test:e2e` 依赖**隔离的、已初始化演示数据的测试后端**。`playwright.config.ts` 仅在设置 `E2E_DATABASE_URL` 时自动启动前端测试服务器（`127.0.0.1:4173`）；未设置时需自行提供该地址。部分用例还要求 `E2E_ADMIN_EMAIL`、`E2E_ADMIN_PASSWORD`、`E2E_GROUP_BUY_ID`、`E2E_SECKILL_ID` 或 `E2E_EXAM_ID`，未满足条件的用例会跳过。请勿让测试连接开发或生产数据库；测试环境配置可参考[后端 README](../backend/README.md)。

## 代码结构

```text
src/
├─ api/          # Axios 客户端、接口调用与 DTO 映射
├─ app/          # 应用初始化
├─ components/   # 通用、用户端与管理端组件
├─ layouts/      # 用户端、用户中心、管理端和认证布局
├─ router/       # 路由表与权限守卫
├─ services/     # 业务用例
├─ stores/       # Pinia 共享状态
├─ types/        # 领域类型
├─ utils/        # 通用工具
└─ views/        # 各区域页面
tests/unit/       # Vitest 测试
tests/e2e/        # Playwright 测试
```

接口客户端位于 [`src/api/client.ts`](src/api/client.ts)：默认以 `/api` 为根路径，附加请求 ID 和写操作幂等键，并在需要时刷新访问令牌。访问令牌保存在运行内存中，会话通过后端刷新接口恢复。

## 构建与部署

运行 `npm run build` 后，静态产物位于 `dist/`。本目录的 [`Dockerfile`](Dockerfile) 使用 Node.js 构建，并由 Nginx 提供静态资源。现有 [`nginx/default.conf`](nginx/default.conf) 将 HTTP 重定向到 HTTPS、为前端路由配置 `index.html` 回退，并将 `/api/` 代理到 `api:3000`；部署时需要提供 TLS 证书、可解析的 `api` 服务和相应上传文件卷。完整容器编排示例见仓库的 `backend/docker-compose.prod.example.yml`。
