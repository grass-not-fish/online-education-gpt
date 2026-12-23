# 知序课堂前后端 API 对接实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将现有 Vue 前端所有业务领域接入 NestJS API，并在全部领域验收后删除前端 Mock seed、业务 localStorage 和演示模式代码。

**Architecture:** 页面继续调用 Store/Service；Service 使用 `frontend/src/api/` 的请求模块和 DTO 映射器，服务端负责身份、权限、交易与并发规则。按领域完成垂直切片，整个迁移在未发布的工作分支中进行，不发布身份已切换但其他受保护领域仍依赖本地用户的中间状态；最终只有 API 实现。

**Tech Stack:** Vue 3、TypeScript、Pinia、Vite、Axios、Vitest、Playwright；NestJS、Prisma、PostgreSQL、Redis、Jest。

**Spec:** `docs/superpowers/specs/2026-12-03-frontend-backend-api-integration-design.md`

## Global Constraints

- 本计划以所引用的 2026-12-03 方案为目标；旧 `frontend/AGENTS.md` 中“一期纯前端”的描述是原有基线，不是本次 API 对接的交付目标。
- 支付仅调用后端模拟支付接口；金额保持整数分，服务端 UTC 时间只在展示时按 `Asia/Shanghai` 格式化。
- 不引入长期 `mock|api` 开关；网络失败不使用 Mock 兜底；不迁移浏览器演示数据。
- 前端业务 HTTP 请求统一使用 Axios；业务数据不写 localStorage；access token 只保存在内存，refresh token 由 HttpOnly Cookie 管理。
- 后端和前端运行 Node.js 26.15.1。在 Codex PowerShell 中先执行 `$env:PATH = 'D:\nvm\v26.15.1;' + $env:PATH` 再运行 npm。
- 后端 E2E 只使用专用测试 PostgreSQL、Redis 和上传目录，绝不连接开发或生产实例。仓库根目录没有 Git；不初始化仓库，也不把提交作为任务步骤。
- 现有用户可见的游客/学员/管理员流程与模拟支付语义须保持；缺少的后端点赞、普通用户图片上传、管理汇总接口在相应任务补齐。

## 文件结构与接口约定

- `frontend/src/api/client.ts`：唯一的 Axios 实例；`apiClient` 以 `/api` 为 `baseURL`，`withCredentials: true`，10 秒超时；`setAccessToken(token: string | null): void` 控制内存令牌。后续补 204、结构化错误和一次 401 刷新重试。
- `frontend/src/api/auth.ts`、`courses.ts`、`learning.ts`、`community.ts`、`coupons.ts`、`orders.ts`、`promotions.ts`、`exams.ts`、`admin.ts`、`uploads.ts`：按领域组织端点，接收后端 DTO 并返回经映射的领域值；避免在 View 中直接请求。
- `frontend/src/api/dto.ts`：后端传输类型，包括 `Page<T> = { items: T[]; page: number; pageSize: number; total: number }`、错误对象、报价和版本字段；只定义实际用到且已核实的响应。
- `frontend/src/api/mappers.ts`：性别、购买类型、订单状态、图片 URL、时间等集中映射；后端未提供字段时调整页面模型，不伪造服务端状态。
- `frontend/src/services/*` 和 `frontend/src/stores/*`：保留合理的页面调用边界；更改与后端状态模型冲突的签名时同步改调用方。服务端数据不做本地事务或本地锁。
- `backend/openapi.json` 由 `npm run openapi:export` 生成，不手工修改。触及的控制器补响应 DTO/注解，并由契约测试验证。

## 防重复提交的双层保护

- **前端交互层**：每个写入表单或购买动作在提交函数入口同步检查并设置表单级 `submitting`；请求期间禁用提交按钮并显示“提交中”，重复点击直接返回。请求结束或失败后恢复可操作状态；防抖只能改善体验，不能代替提交守卫。
- **前端请求层**：一次逻辑提交生成一个 `Idempotency-Key`，由该次提交持有并显式传给 API 模块。同一内容因超时等不确定结果而重试时复用原 key；确认完成或放弃后，新提交才生成新 key。`client.ts` 当前仅为每次 HTTP 请求自动补 key，不能单独防止两次点击产生两个不同 key；请求拦截器不得覆盖显式传入的 key，也不得对不确定结果的写操作自动换 key 重试。
- **后端幂等层**：按用户、操作作用域和 key 记录请求摘要与结果；同 key 同内容返回首次结果，同 key 不同内容返回 409。并发到达的同 key 请求必须串行化或安全等待首次结果，不能执行两次业务写入。
- **后端业务约束**：交易、领券、参团、秒杀和交卷等操作在数据库事务内执行，并以相应唯一约束或终态检查保证业务唯一性。即使两次点击带了不同 key，也只形成一条有效记录，库存、优惠券、权益和评分等副作用只发生一次。

## Review Focus

1. 多个请求同时遇到 401：只发生一次 refresh，失败时全部结束且不循环重试（任务 2、3）。
2. 用户切换优惠券后旧报价仍保留：提交只使用当前券对应的有效 `quoteId`，过期报价显示重报入口（任务 9）。
3. 支付/参团等操作遭遇快速重复点击或超时后重试：前端只发送一次在途提交并复用原 `Idempotency-Key`；即使收到不同 key，后端仍不产生第二笔交易或重复副作用（任务 8–11）。
4. 学员直接请求未购买课程的媒体：接口拒绝，浏览器播放器不能绕过鉴权（任务 6）。
5. 管理员并发编辑课程：使用最新版本的 `If-Match`，遇到版本冲突或缺少版本头（如 409/428）时重新读取并提示冲突（任务 12）。

---

### Task 1: 建立可重复的联调环境与契约清单

**Files:** Modify `frontend/vite.config.ts`, `frontend/playwright.config.ts`, `backend/src/common/openapi.ts` 及触及的控制器响应注解；Create `docs/operations/frontend-api-integration.md`, `frontend/tests/unit/api/contracts.spec.ts`。

**Interfaces:** 开发请求相对路径 `/api/...`；测试前端 Origin `http://127.0.0.1:4173` 必须匹配测试后端 `CORS_ORIGIN`。`frontend/src/api/dto.ts` 使用本任务核实的契约。

- [ ] 从 `backend/openapi.json` 和控制器/响应构造器逐项记录本计划所用端点的请求体、返回体、状态码、鉴权、分页和错误码；补缺失响应注解并重新导出 OpenAPI。
- [ ] 在测试中固定检查关键契约：`/api/auth/login`、`/api/courses`、`/api/orders/quotes`、`/api/orders`、`/api/attempts/{id}/submit`、后台课程 `If-Match`；先运行使缺失项失败，再补注解/类型并重跑。
- [ ] 配置 Vite `/api` 代理；文档写明 `backend/.env`、PostgreSQL/Redis/Worker 启动、`/health/ready` 检查，以及生产同源 HTTPS 和 SPA 回退要求。Docker 镜像不可用时可用本地 Nest 开发进程联调。
- [ ] 验证：后端 `npm run openapi:export`、相关契约测试、`npm run typecheck`；前端 `npm run test -- tests/unit/api/contracts.spec.ts`。没有可用 API 时停止真实联调，但可继续离线单元任务。

### Task 2: HTTP 客户端与 DTO 映射

**Files:** Modify `frontend/src/api/client.ts`, `frontend/tests/unit/api/client.spec.ts`; Create `frontend/src/api/dto.ts`, `frontend/src/api/mappers.ts`, `frontend/tests/unit/api/mappers.spec.ts`。Axios 依赖及实例基础配置已建立，任务从错误/刷新能力继续。

**Interfaces:** 领域请求模块使用 `apiClient.get/post/patch/put/delete<T>(path, ...)`；`ApiError` 包含 HTTP 状态、后端 `code/message/fieldErrors`。传给实例的 path 不重复拼 `/api`；`Idempotency-Key` 通过 Axios 请求配置 headers 传入。

- [ ] 先写失败测试：JSON 和 204、网络/超时、结构化 422、错误 401、幂等头、显式传入的 key 在重试时保持不变、并发 401 只触发一次刷新且重试至多一次。
- [ ] 在已有 Axios 实例上实现结构化错误、204 处理与受控的 refresh 响应拦截器；401 后原请求最多重发一次，不能对不确定结果的写请求盲目重发。
- [ ] 写映射测试并实现 `undisclosed↔unspecified`、`group_buy↔group-buy`、订单状态、`coverFileId` 到 `/api/files/{id}`；金额保持整数，未知枚举报清晰错误。
- [ ] 验证：`npm run test -- tests/unit/api/client.spec.ts tests/unit/api/mappers.spec.ts`、`npm run typecheck`。

### Task 3: 后端身份与前端路由切换

**Files:** Create `frontend/src/api/auth.ts`; Modify `frontend/src/services/authService.ts`, `frontend/src/stores/authStore.ts`, `frontend/src/router/guard.ts`, `frontend/src/app/createApp.ts`, `frontend/src/types/auth.ts`, `frontend/src/views/auth/LoginView.vue`, `frontend/src/views/auth/RegisterView.vue`; Rewrite `frontend/tests/unit/services/authService.spec.ts`, `frontend/tests/unit/router/guard.spec.ts`, `frontend/tests/unit/views/LoginView.spec.ts`, `frontend/tests/unit/views/RegisterView.spec.ts`。

**Interfaces:** `initializeAuth(): Promise<void>` 在首次受保护导航前调用；`login(email,password)` 使用 `/api/auth/login`，`register` 使用 `/api/auth/register`，`logout` 使用 `/api/auth/logout`，刷新使用 `/api/auth/refresh`，资料由 `/api/me` 确认。Store 的 `currentUser` 来源于内存中的公开用户 DTO，不再含密码。

- [ ] 测试游客直达受保护页、刷新页面恢复身份、刷新失败回登录、管理员固定进入 `/admin`、普通用户合法 redirect、无权限 403、并发 refresh；先运行失败。
- [ ] 改 auth Service、Store、守卫与登录注册页面；删除 API 运行路径上的本地密码、用户表、会话键读写；处理异步初始化时的加载态。
- [ ] 验证：上述测试、`npm run typecheck`、`npm run lint`；浏览器联调登录/刷新/退出，检查 Cookie 的 `Path=/api/auth`、Origin 与生产 HTTPS。

### Task 4: 首页、公开课程和活动浏览

**Files:** Create `frontend/src/api/courses.ts`, `frontend/src/api/promotions.ts`; Modify `frontend/src/services/homeService.ts`, `frontend/src/services/courseService.ts`, `frontend/src/services/promotionService.ts`, `frontend/src/stores/courseStore.ts`, `frontend/src/views/user/{HomeView,CourseListView,CourseDetailView,GroupBuyListView,GroupBuyDetailView,SeckillListView,SeckillDetailView}.vue`; Rewrite related Home/Course/Promotion unit tests。

**Interfaces:** `GET /api/home/featured`、`/api/home/promotions`、`/api/courses?page&pageSize&keyword`、`/api/courses/{id}`、`/api/group-buys`、`/api/seckills` 及详情。课程列表消费 `Page<T>`，首页 DTO 不强行当完整 Course。

- [ ] 写失败测试覆盖公开列表分页/搜索、详情 404、空结果、促销 `serverTime` 和课程摘要缺少章节字段。
- [ ] 将页面数据改用 API，并把真正需要的字段映射到独立列表/详情模型；翻页请求服务端，避免只取首屏后本地筛选。
- [ ] 验证：相关 Vitest、类型检查；浏览器以游客访问首页、列表、详情及活动页面。

### Task 5: 用户资料与普通用户图片上传

**Files:** Modify `backend/src/modules/uploads/{uploads.controller.ts,uploads.service.ts,uploads.module.ts}`, `backend/src/modules/users/{users.controller.ts,users.service.ts}`, 相关 DTO；Create `backend/tests/api/user-uploads.e2e-spec.ts`, `frontend/src/api/uploads.ts`; Modify `frontend/src/services/imageUploadService.ts`, `frontend/src/views/user-center/{ProfileView,PasswordView}.vue`, `frontend/src/views/user/CommunityCreateView.vue`; Rewrite image/profile tests。

**Interfaces:** 新增受保护的普通用户图片上传端点，返回 `fileId`，只允许头像和帖子配图所需的图片类型/尺寸；公开文件仍使用 `GET /api/files/{id}`。资料更新调用 `PATCH /api/me/profile`，密码修改调用 `POST /api/me/password`。

- [ ] 先写后端失败测试：普通用户可上传允许的图片，游客/越权/过大/错误类型拒绝；上传文件不能伪装为管理员媒体。写前端失败测试：上传返回 fileId 后再提交资料/帖子，`undisclosed` 映射正确。
- [ ] 增加最小用户上传接口及 OpenAPI 契约；前端改为 multipart 上传和 fileId 提交，移除当前运行路径的 Data URL 上传。
- [ ] 验证：后端目标 E2E 使用独立环境；前端相关 Vitest、类型检查；修改密码后重新登录。

### Task 6: 学习记录、章节媒体与收藏

**Files:** Create `frontend/src/api/learning.ts`; Modify `frontend/src/services/{learningService,favoriteService}.ts`, `frontend/src/views/user/{CourseDetailView,CourseLearningView}.vue`, `frontend/src/views/user-center/{StudyRecordsView,FavoritesView}.vue`; Rewrite learning/favorite/view tests。

**Interfaces:** `GET /api/courses/{courseId}/chapters/{chapterId}`、对应 `/media`、`POST /api/me/learning/{courseId}/chapters/{chapterId}/visit`、`GET /api/me/learning`、`GET /api/me/favorites`、`PUT|DELETE /api/me/favorites/{courseId}`。媒体由带 Bearer 的请求获取并创建可释放的 Blob URL，或者使用经验证的等价鉴权播放方案。

- [ ] 先写失败测试：未购买被拒绝、已购可读取、章节访问刷新后保留、Blob URL 在切换/卸载时释放、收藏状态来自服务端。
- [ ] 移除页面对完整本地课程章节与本地订单的依赖；按服务端目录、内容和学习记录渲染。
- [ ] 验证：相关 Vitest；专用测试环境验证学员与非拥有者媒体访问差异。

### Task 7: 社区读写与点赞

**Files:** Modify `backend/prisma/schema.prisma` 并新增 migration、`backend/src/modules/community/{community.controller.ts,community.service.ts,community.repository.ts}`、响应 DTO、`backend/tests/api/community.e2e-spec.ts`; Create `frontend/src/api/community.ts`; Modify `frontend/src/services/communityService.ts`, `frontend/src/views/user/{CommunityListView,CommunityDetailView,CommunityCreateView}.vue`, `frontend/src/views/user-center/MyPostsView.vue`; Rewrite community tests。

**Interfaces:** 现有帖子/评论/回复端点保持；新增按用户可重复调用而结果稳定的点赞/取消点赞端点，详情返回点赞数和当前用户是否已点赞，不能暴露全量 `likedBy` 用户 ID。帖子图片使用任务 5 的 fileId。

- [ ] 先写后端失败测试：同一用户重复点赞、取消点赞、游客只读、并发请求、删除帖子后的关联清理；前端测试游客评论回跳、两层回复、点赞状态和 403。
- [ ] 添加最小 Prisma 迁移、服务端点赞接口与契约；前端按服务端分页/详情和返回状态展示，不再本地维护作者表及点赞数组。
- [ ] 验证：后端 migration 和社区 E2E 在专用库通过；前端相关 Vitest 与类型检查。

### Task 8: 优惠券领取与展示

**Files:** Create `frontend/src/api/coupons.ts`; Modify `frontend/src/services/couponService.ts`, `frontend/src/views/user-center/CouponsView.vue`, `frontend/src/views/user/CourseDetailView.vue`, `backend/tests/integration/coupons/concurrency.spec.ts`, `backend/tests/api/coupons.e2e-spec.ts`; Rewrite coupon tests。

**Interfaces:** `GET /api/courses/{id}/claimable-coupons`、`POST|GET /api/me/coupons`、`GET /api/orders/usable-coupons?courseId=...`。领取只提交 `templateId`；券可用性和金额由后端判定。

- [ ] 写失败测试：快速双击领取只发一次请求、提交中按钮禁用且失败后可重试；后端同 key 回放、不同 key 并发领取仍仅一张券；覆盖过期/停用券、空列表、分页与不可用券不会进入结算选项。
- [ ] 将领取和查询改为 API；领取动作使用表单级 `submitting` 守卫并持有提交 key，去掉运行时的本地券状态计算。
- [ ] 验证：相关 Vitest，后端优惠券专用 E2E，类型检查。

### Task 9: 普通购买、报价与模拟支付

**Files:** Create `frontend/src/api/orders.ts`; Modify `frontend/src/services/orderService.ts`, `frontend/src/stores/checkoutStore.ts`, `frontend/src/views/user/{CheckoutView,PaymentSuccessView}.vue`, `frontend/src/views/user-center/OrdersView.vue`, `backend/tests/concurrency/orders/idempotency.spec.ts`, `backend/tests/api/orders.e2e-spec.ts`; Rewrite order/checkout/payment tests；Create `frontend/tests/e2e/api-checkout.spec.ts`。

**Interfaces:** `quoteOrder` 返回服务端 `quoteId/expiresAt` 及金额；`POST /api/orders` 只提交 `quoteId` 和 `Idempotency-Key`，非零待支付订单再调用 `POST /api/payments/{id}/simulate`；0 元订单按服务端结果直接完成。订单列表 `GET /api/me/orders` 分页。

- [ ] 写失败测试：券切换后只使用最新报价、报价过期、0 元无需支付；快速双击只发一次下单/支付请求且按钮显示“提交中”，失败后可重试并复用原 key；后端同 key 回放、同 key 不同内容返回 409、不同 key 购买同一课程仍只有一笔有效订单且券和权益只处理一次；429/409/422 可见，支付结果从服务端订单响应确认。
- [ ] 把结算 Store 改为服务端状态机；报价失败或过期时重新报价；下单和支付分别设置同步 `submitting` 守卫，每次逻辑提交生成并在重试期间保存 key，不凭本地状态推定已支付。
- [ ] 验证：目标 Vitest 和 API E2E；后端订单 E2E 在专用库；检查刷新后订单仍存在且金额一致。

### Task 10: 拼团和秒杀交易

**Files:** Modify `frontend/src/api/promotions.ts`, `frontend/src/services/{groupBuyService,seckillService,promotionService}.ts`, `frontend/src/stores/checkoutStore.ts`, 活动详情及结算/结果页面、`backend/tests/concurrency/promotions/{group-buy,seckill}.spec.ts`；Rewrite promotion/group/seckill tests；Create `frontend/tests/e2e/api-promotions.spec.ts`。

**Interfaces:** 活动报价带 `purchaseKind/promotionId`，拼团加入时还带 `groupId`；`POST /api/group-buys/{id}/groups`、`POST /api/groups/{id}/join`、`POST /api/seckills/{id}/purchase` 均提交 `quoteId` 和幂等头。结果显示接口返回的订单与团状态。

- [ ] 写失败测试：进行中/已结束、库存为零、快速重复点击只发一次参团/秒杀请求、网络超时重试复用 key；后端不同 key 的重复参团或秒杀购买仍只产生一次参与及库存扣减；覆盖成团前不可学习、团失败退款状态。
- [ ] 参团与秒杀购买动作加入同步 `submitting` 守卫、禁用按钮和“提交中”反馈；将本地库存扣减、成团结算与订单生成从运行时路径移除，页面按后端 `serverTime` 与返回状态渲染。
- [ ] 验证：目标 Vitest、API E2E、后端相关 E2E；手动查看跨用户参加同一团的状态同步。

### Task 11: 学员考试与作答

**Files:** Create `frontend/src/api/exams.ts`; Modify `frontend/src/services/examService.ts`, `frontend/src/stores/examStore.ts`, `frontend/src/views/user/{ExamListView,ExamDetailView,ExamTakingView}.vue`, `frontend/src/views/user-center/ExamRecordsView.vue`, `backend/tests/concurrency/exams/submission.spec.ts`; Rewrite exam tests；Create `frontend/tests/e2e/api-exam.spec.ts`。

**Interfaces:** `GET /api/exams`、详情、`POST /api/exams/{id}/attempts`、`PUT /api/attempts/{id}/answers/{questionSnapshotId}`、`POST /api/attempts/{id}/submit`、`GET /api/me/exam-attempts` 与结果。以服务端 attempt、快照题 ID、截止时间和成绩为准。

- [ ] 写失败测试：刷新恢复未交卷 attempt、答案保存、快速双击交卷只发一次请求、超时与手动提交竞态仅一条正式记录、不同 key 重复交卷也只判分一次、已提交禁止再次作答、结果与服务端一致。
- [ ] 重写答题 Store 的加载/保存/提交状态；交卷加入同步 `submitting` 守卫、禁用按钮和 key 复用，移除浏览器端正式评分及本地考试记录；倒计时仅负责提示与触发提交，不覆盖服务端结果。
- [ ] 验证：目标 Vitest、API E2E、后端考试 E2E。

### Task 12: 管理课程、章节与媒体

**Files:** Create `frontend/src/api/admin.ts`; Modify `frontend/src/services/courseService.ts`, `frontend/src/views/admin/courses/{CourseListAdminView,CourseWorkspaceView}.vue`, `frontend/src/components/course/CourseEditor.vue`, `frontend/src/services/imageUploadService.ts`; Rewrite `frontend/tests/unit/views/{AdminCourseViews,AdminActions}.spec.ts` 与 `frontend/tests/unit/components/CourseEditor.spec.ts`。

**Interfaces:** `/api/admin/courses` 的列表/详情/创建/编辑/类型/发布/下架/章节增删改移；每次写操作以详情返回的 `version` 设置 `If-Match`，成功后更新本地显示版本。上传先获得 fileId，随后引用它。

- [ ] 写失败测试：草稿创建与发布、快速双击创建只发一次请求、提交中按钮禁用且失败后可重试、首章节锁定类型、封面/媒体 fileId、版本冲突及缺少 `If-Match`（后端 428）、服务端校验错误展示。
- [ ] 将管理课程 Service 与页面改为 API；创建/保存动作加入同步 `submitting` 守卫并显式传入提交 key；使用服务端版本和权限结果，冲突时重新读取而非覆盖他人修改。
- [ ] 验证：相关 Vitest、类型检查；管理员浏览器流程创建课程、上传章节、发布，学员端可见。

### Task 13: 管理活动、优惠券、题库、考试及屏蔽词

**Files:** Expand `frontend/src/api/admin.ts`; Modify `frontend/src/services/{promotionService,couponService,questionService,examService,blockedWordService}.ts`, `frontend/src/views/admin/promotions/{GroupBuyAdminView,SeckillAdminView,PromotionFormView}.vue`, `frontend/src/views/admin/coupons/{CouponListAdminView,CouponCreateView}.vue`, `frontend/src/views/admin/exams/{QuestionListView,QuestionCreateView,ExamListAdminView,ExamDetailAdminView,ExamCreateView}.vue`, `frontend/src/views/admin/community/BlockedWordsAdminView.vue`; Rewrite related admin tests。

**Interfaces:** 后端 `/api/admin/promotions`、`/api/admin/coupon-templates`、`/api/admin/questions`、`/api/admin/exams`、`/api/admin/blocked-words`；活动显式提交后端 `version`，考试发布后读取快照，不沿用本地对象结构假设。

- [ ] 每个管理领域先写失败测试：创建/编辑/发布、快速双击创建只发一次请求且失败后可重试、服务端错误、角色拒绝；活动版本冲突、券停启、题库答案与考试快照各覆盖一条关键路径。
- [ ] 按领域逐个替换 Service 和页面；写入表单加入同步 `submitting` 守卫、禁用按钮和一次逻辑提交一个 key；删除运行路径的本地业务规则与写入，保留输入校验和展示计算。
- [ ] 验证：各领域目标 Vitest、类型检查、后端相关 E2E；管理员和普通用户分别访问管理路由。

### Task 14: 管理首页汇总接口

**Files:** Create `backend/src/modules/admin-dashboard/{admin-dashboard.controller.ts,admin-dashboard.service.ts,admin-dashboard.module.ts}`, `backend/tests/api/admin-dashboard.e2e-spec.ts`; Modify `backend/src/app.module.ts`, `frontend/src/api/admin.ts`, `frontend/src/views/admin/AdminDashboardView.vue`; Rewrite `frontend/tests/unit/views/AdminDashboardView.spec.ts`。

**Interfaces:** `GET /api/admin/dashboard/summary` 仅返回页面所需的用户、课程、拼团、秒杀、考试、优惠券计数及已发布数量，不返回用户列表或个人信息。

- [ ] 后端先写失败测试：管理员可读、普通用户/游客拒绝、计数与数据库一致；前端先写失败测试：加载/空/错误展示。
- [ ] 实现聚合查询和接口，前端改用单次汇总请求，移除 `listUsers()` 及为了首页计数拉取全量列表的逻辑。
- [ ] 验证：后端目标 E2E、前端目标 Vitest 与类型检查。

### Task 15: 删除 Mock、重建测试并完成交付

**Files:** Delete `frontend/src/mock/`, `frontend/src/repositories/{versionedStorage,storageKeys,localDatabase,localTransaction,localLock}.ts`、本地上传适配器和只验证本地持久化的测试（先确认无引用）；Modify `frontend/tests/setup.ts`, `frontend/tests/e2e/checkout-concurrency.spec.ts`, 其余依赖 `resetDemoData` 的测试、演示重置入口和 Mock 文案；Create `frontend/tests/e2e/api-user-journey.spec.ts` 及部署配置/说明。

**Interfaces:** 最终前端只有 API 数据源。仅允许非敏感 UI 偏好存浏览器；不读取旧 `zhixu.*.v1` 业务键。旧键如需清理，只删除本产品已知键，不清空整个 localStorage。

- [ ] 先建立 API 环境的完整游客、学员、管理员 E2E，并将依赖 seed/reset 的单测改为 Axios adapter 边界替身或专用测试环境行为测试；删除只证明旧本地实现的测试。
- [ ] 用 `rg` 列出所有 `src/mock`、`readVersioned`、`writeVersioned`、`resetDemoData`、业务 `localStorage` 引用；在每个领域已通过 API 验收后删除旧代码，保留仍使用的纯计算工具。
- [ ] 检查最终构建没有 `VITE_DATA_SOURCE` 或 Mock fallback；网络断开/401/403/422/409/429、分页、媒体权限、刷新恢复身份均有测试与可见反馈。端到端覆盖双击只发一次请求、失败后可重试且沿用同一 key、同 key 回放与不同内容 409、不同 key 重复提交仍仅一条有效业务记录且副作用只发生一次。
- [ ] 前端依次运行 `npm run test`、`npm run typecheck`、`npm run lint`、`npm run test:e2e`、`npm run build`；后端在专用环境运行 `npm run format:check`、`npm run lint`、`npm run typecheck`、`npm test -- --runInBand`、`npm run test:e2e`、`npm run build`。
- [ ] 部署前端静态资源与后端同源 HTTPS 代理，检查 `/health/ready`、登录刷新 Cookie、游客/学员/管理员关键流程和 Worker；记录实际部署地址、配置项与尚存限制。

## 实施顺序与停靠点

任务 1–3 是所有后续工作的基础；任务 4–8 建立内容与学员路径；任务 9–11 完成交易及考试；任务 12–14 完成管理端；任务 15 是统一清理与上线门槛。每个任务先运行目标失败测试，再做最小实现、验证目标测试。只有任务 15 完成后才能宣称“前端已经完全切换到 API 且无 Mock”。
