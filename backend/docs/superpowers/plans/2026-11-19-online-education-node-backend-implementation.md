# 知序课堂 Node.js 后端 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 使用 Node.js、TypeScript、NestJS、Prisma、PostgreSQL、Redis 和 BullMQ 构建“知序课堂”全新后端，并与现有 Vue 前端接口契约对齐。

**Architecture:** 单个 NestJS 模块化单体承载 HTTP API，业务模块通过 Application Service 和 Repository 隔离，Prisma 负责普通数据访问，受控原生 SQL 负责行锁、条件更新和 PostgreSQL 高级约束。BullMQ Worker 复用应用层处理定时结算、考试超时和媒体检测；PostgreSQL 是业务事实源，Redis 只承担队列、限流和短缓存。

**Tech Stack:** Node.js 26 LTS、TypeScript strict、NestJS + Fastify Adapter、Prisma ORM/Migrate、PostgreSQL、Redis、BullMQ、`@nestjs/swagger`、Argon2、JWT、Jest、Supertest、Testcontainers、ESLint、Prettier、Pino、FFmpeg/ffprobe。

**Spec:** `docs/superpowers/specs/2026-11-19-online-education-backend-design.md`

## Global Constraints

- 运行时固定为 Node.js 26 LTS，源码使用 TypeScript 严格模式；包管理器使用 npm 并提交 `package-lock.json`。
- 金额统一使用整数分；数据库时间使用 `TIMESTAMPTZ`/UTC；界面时间按 `Asia/Shanghai` 展示。
- PostgreSQL 是业务事实源；Redis 不得成为库存、订单、权益、优惠券或考试状态的唯一来源。
- API、Worker 与定时任务不得在 Controller/Processor 中直接堆放业务规则；跨领域写入由 Application Service 控制事务。
- 普通事务使用 Prisma transaction client；行锁、advisory lock、exclusion constraint、`SKIP LOCKED` 和条件扣库存集中封装为参数化 SQL。
- 所有图片与媒体文件写入 `uploadFiles/YYYY/MM/DD/<uuid>.<ext>`；数据库只保存相对路径和元数据。
- 不接入真实支付、短信、邮件、直播、私信、关注、举报、多语言或微服务。
- 后端按全新系统初始化演示种子，不迁移浏览器 `localStorage` 数据。
- Prisma migration 是数据库结构唯一变更路径；生产禁止 `prisma db push`。
- 若当前目录尚未启用 Git，不自动初始化；各任务的 Commit 步骤仅在 Git 已可用时执行。

## Review Focus

- 同一 `Idempotency-Key` 携带不同请求体时必须返回 409，不能误返回第一次响应；Task 7 增加覆盖测试。
- 文件已经原子移动但数据库写入失败时，磁盘不能永久遗留无记录文件；Task 3 增加故障注入与清理测试。
- Redis/BullMQ 短时丢失任务后，团购结算和考试超时必须能由 PostgreSQL 周期扫描恢复；Tasks 8、9 增加恢复测试。
- 客户端时钟错误不能改变活动、优惠券、报价或考试结果；Tasks 6、8、9 使用固定数据库/服务端时间测试。
- Prisma transaction 内误用全局 Client 会破坏原子性；Task 1 增加分层/依赖约束测试，Tasks 7、8 使用真实数据库验证回滚。

---

## File Map

```text
src/
├─ main.ts                         # HTTP 入口、Fastify、Swagger、全局管道
├─ worker.ts                       # BullMQ Worker 入口
├─ app.module.ts                   # 根模块
├─ common/                         # Guard、Pipe、Filter、DTO、装饰器
├─ core/
│  ├─ config/                      # 环境配置及启动校验
│  ├─ database/                    # Prisma Client、事务端口、原生 SQL
│  ├─ redis/                       # Redis/BullMQ 连接
│  ├─ security/                    # JWT、Argon2、Origin 与角色策略
│  ├─ idempotency/                 # 幂等记录与响应回放
│  ├─ logging/                     # Pino、Request ID、脱敏
│  └─ time/                        # UTC 与 Shanghai 展示辅助
├─ modules/
│  ├─ auth/ users/                 # 会话、资料、密码、用户中心
│  ├─ uploads/ courses/            # 文件、课程、章节、发布状态
│  ├─ learning/                    # 权益、学习记录、收藏
│  ├─ coupons/ orders/             # 券、报价、订单、模拟支付
│  ├─ promotions/                  # 拼团、团组、秒杀、结算
│  ├─ exams/                       # 题库、考试、答题、判分
│  └─ community/                   # 帖子、评论、回复、屏蔽词
└─ queues/                         # BullMQ 注册、Processor、Scheduler
prisma/
├─ schema.prisma                   # 模型与普通索引
├─ migrations/                     # Prisma migration + 高级 SQL
└─ seed.ts                         # 确定性演示种子
tests/
├─ unit/ integration/ api/         # 分层测试
├─ concurrency/                    # 并发与锁测试
├─ architecture/                   # 依赖边界测试
└─ e2e/                            # 跨领域流程
```

### Task 1: 工程基础、数据库、错误契约与质量门禁

**Files:**
- Create: `package.json`, `package-lock.json`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`
- Create: `eslint.config.mjs`, `.prettierrc.json`, `.env.example`, `jest.config.ts`
- Create: `src/main.ts`, `src/worker.ts`, `src/app.module.ts`
- Create: `src/core/config/config.module.ts`, `src/core/config/env.schema.ts`
- Create: `src/core/database/database.module.ts`, `src/core/database/prisma.service.ts`, `src/core/database/transaction.types.ts`
- Create: `src/core/redis/redis.module.ts`, `src/core/logging/logging.module.ts`
- Create: `src/core/security/rate-limit.module.ts`
- Create: `src/common/filters/api-exception.filter.ts`, `src/common/dto/page.dto.ts`
- Create: `src/modules/health/health.controller.ts`, `src/modules/health/health.module.ts`
- Create: `prisma/schema.prisma`, `docker-compose.yml`
- Test: `tests/api/health.e2e-spec.ts`, `tests/architecture/layer-boundaries.spec.ts`, `tests/setup/global-setup.ts`

**Interfaces:**
- Produces: `PrismaService`, `TransactionClient`, `PageDto<T>`, global error `{ code, message, fieldErrors?, requestId }`.
- Produces: `GET /health/live`, `GET /health/ready`, validated configuration, reusable Redis-backed rate-limit policies and Docker services for PostgreSQL/Redis.

- [ ] **Step 1: Scaffold the NestJS/Fastify project and quality scripts**

Define scripts `start:dev`, `start:worker`, `build`, `lint`, `format:check`, `typecheck`, `test`, `test:e2e`, `prisma:generate`, `migrate:dev`, `migrate:deploy`, `seed:demo` and install only the dependencies named by the spec.

- [ ] **Step 2: Write failing health, error-shape, configuration and layer-boundary tests**

```ts
it('returns readiness only when PostgreSQL is reachable', async () => {
  await request(app.getHttpServer()).get('/health/ready').expect(200)
})

it('forbids controllers from importing PrismaService or @prisma/client', () => {
  expect(findForbiddenControllerImports()).toEqual([])
})
```

Configuration tests must reject missing `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` and `UPLOAD_ROOT`.

- [ ] **Step 3: Run the focused tests and verify failure**

Run: `npm test -- tests/api/health.e2e-spec.ts tests/architecture/layer-boundaries.spec.ts --runInBand`

Expected: FAIL because app bootstrap, Prisma service and endpoints do not exist.

- [ ] **Step 4: Implement bootstrap, validated config, Prisma lifecycle, Redis connection, logging and exception mapping**

Use `FastifyAdapter`; enable global validation with transformation, whitelist and unknown-field rejection; generate Swagger under `/api/docs` outside production or behind admin protection. Add named rate-limit policies for authentication, admin writes, uploads and high-risk commerce endpoints; Redis failure must fail closed for login abuse protection and use a documented local fallback for ordinary endpoints.

- [ ] **Step 5: Create the initial migration and test database lifecycle**

Run: `docker compose up -d postgres redis && npm run prisma:generate && npm run migrate:dev -- --name foundation`

Expected: PostgreSQL/Redis healthy and migration succeeds on an empty database.

- [ ] **Step 6: Run foundation gates**

Run: `npm run lint && npm run typecheck && npm test -- tests/api/health.e2e-spec.ts tests/architecture/layer-boundaries.spec.ts --runInBand && npm run build`

Expected: all commands exit 0.

- [ ] **Step 7: Commit the foundation when Git is available**

```bash
git add package.json package-lock.json nest-cli.json tsconfig*.json eslint.config.mjs .prettierrc.json .env.example jest.config.ts docker-compose.yml src prisma tests
git commit -m "chore: scaffold NestJS backend foundation"
```

### Task 2: 用户、认证、会话与角色权限

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `src/modules/users/users.module.ts`, `src/modules/users/users.repository.ts`, `src/modules/users/users.service.ts`, `src/modules/users/users.controller.ts`
- Create: `src/modules/users/dto/profile.dto.ts`, `src/modules/users/domain/user.types.ts`
- Create: `src/modules/auth/auth.module.ts`, `src/modules/auth/auth.controller.ts`, `src/modules/auth/auth.service.ts`, `src/modules/auth/session.repository.ts`
- Create: `src/modules/auth/dto/login.dto.ts`, `register.dto.ts`, `refresh.dto.ts`, `password.dto.ts`
- Create: `src/core/security/jwt.service.ts`, `password.service.ts`, `access-token.guard.ts`, `roles.guard.ts`, `roles.decorator.ts`, `origin.guard.ts`
- Test: `tests/unit/auth/password.spec.ts`, `tests/api/auth.e2e-spec.ts`, `tests/api/authorization.e2e-spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, global error/filter and config from Task 1.
- Produces: `POST /api/auth/register|login|refresh|logout`, `GET /api/me`, `PATCH /api/me/profile`, `POST /api/me/password`.
- Produces: `CurrentUser { id: string; role: 'user' | 'admin' }`, `@Roles(...roles)` and resource-authorization helpers.

- [ ] **Step 1: Add User and AuthSession Prisma models and write migration tests**

Assert email uniqueness, refresh token family/revocation columns and password hash never appears in API DTOs.

- [ ] **Step 2: Write failing password, registration, login, rotation and authorization tests**

```ts
expect(isRegistrationPassword('abc12345')).toBe(true)
expect(isRegistrationPassword('abcdefgh')).toBe(false)
expect(isRegistrationPassword('abc1234!')).toBe(false)
```

API tests must verify registration does not log in, login errors do not disclose whether email exists, refresh rotates the token, reuse revokes the family, user gets 403 on admin endpoints, and password change revokes all sessions.
Add a login-rate test that exceeds the configured test threshold and receives 429 without changing the error body to disclose account existence.

- [ ] **Step 3: Run tests and verify failure**

Run: `npm test -- tests/unit/auth tests/api/auth.e2e-spec.ts tests/api/authorization.e2e-spec.ts --runInBand`

Expected: FAIL with missing auth modules.

- [ ] **Step 4: Implement users, Argon2id, JWT access tokens and rotating refresh sessions**

Access token default is 15 minutes; refresh cookie is `HttpOnly`, `Secure` in production, `SameSite=Lax`, scoped to refresh/logout endpoints. Validate Origin/Referer on cookie-authenticated endpoints.

- [ ] **Step 5: Implement profile/password endpoints and role guards**

Profile permits only nickname, avatar and gender; email/role are read-only. Registration always creates role `user`.

- [ ] **Step 6: Run auth verification**

Run: `npm run typecheck && npm test -- tests/unit/auth tests/api/auth.e2e-spec.ts tests/api/authorization.e2e-spec.ts --runInBand`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add prisma src/modules/auth src/modules/users src/core/security tests/unit/auth tests/api/auth.e2e-spec.ts tests/api/authorization.e2e-spec.ts
git commit -m "feat: add secure authentication and roles"
```

### Task 3: 本地文件上传、媒体检测与安全读取

**Files:**
- Modify: `prisma/schema.prisma`, `src/app.module.ts`, `src/worker.ts`
- Create: `src/modules/uploads/uploads.module.ts`, `uploads.controller.ts`, `uploads.service.ts`, `uploads.repository.ts`
- Create: `src/modules/uploads/domain/upload.types.ts`, `src/modules/uploads/dto/upload-response.dto.ts`
- Create: `src/modules/uploads/infrastructure/local-file-storage.ts`, `file-inspector.ts`, `media-probe.ts`
- Create: `src/queues/media-inspection.processor.ts`, `src/queues/file-cleanup.processor.ts`
- Test: `tests/unit/uploads/path.spec.ts`, `tests/integration/uploads/storage.spec.ts`, `tests/api/uploads.e2e-spec.ts`

**Interfaces:**
- Consumes: `CurrentUser`, role guards, Prisma and BullMQ connection.
- Produces: `UploadRecord`, `LocalFileStorage.save(stream, metadata): Promise<SavedFile>` and `resolveInsideUploadRoot(relativePath): string`.
- Produces: `POST /api/admin/uploads/images`, `POST /api/admin/uploads/media`, `GET /api/admin/uploads/:id`, `GET /api/files/:id`.

- [ ] **Step 1: Add UploadFile model and failing path/storage tests**

Tests must assert Shanghai date directory, UUID filename, server-derived extension, traversal rejection and `resolve()` containment.

- [ ] **Step 2: Add failing upload API tests**

Cover PNG/JPEG/WebP 2 MiB limit, spoofed extension, unauthorized upload, public cover read, protected lesson denial, pending media and rejected media.
Also exceed the upload rate policy and assert 429 before a temporary file is created.

- [ ] **Step 3: Add the crash-window test from Review Focus**

Inject repository failure after atomic rename; assert the file is deleted immediately or recorded for cleanup, then run cleanup twice and assert idempotency.

- [ ] **Step 4: Run tests and verify failure**

Run: `npm test -- tests/unit/uploads tests/integration/uploads tests/api/uploads.e2e-spec.ts --runInBand`

Expected: FAIL with missing upload module.

- [ ] **Step 5: Implement streaming storage and synchronous image inspection**

Use Fastify multipart stream, `crypto` hash, magic-byte detection, `sharp`, same-filesystem `rename`, and relative paths only. Never buffer whole media files.

- [ ] **Step 6: Implement BullMQ ffprobe inspection and access policy**

Image becomes `active` synchronously; audio/video becomes `pending`, then `active` or `rejected`. Local development streams files; production returns an internal Nginx redirect after authorization.

- [ ] **Step 7: Verify upload behavior**

Run: `npm run typecheck && npm test -- tests/unit/uploads tests/integration/uploads tests/api/uploads.e2e-spec.ts --runInBand`

Expected: PASS and all test files remain under the test-specific temporary upload root.

- [ ] **Step 8: Commit**

```bash
git add prisma src/modules/uploads src/queues src/worker.ts src/app.module.ts tests/unit/uploads tests/integration/uploads tests/api/uploads.e2e-spec.ts
git commit -m "feat: add secure local media storage"
```

### Task 4: 课程、章节、公开目录与管理端状态机

**Files:**
- Modify: `prisma/schema.prisma`, `src/app.module.ts`
- Create: `src/modules/courses/courses.module.ts`, `courses.controller.ts`, `admin-courses.controller.ts`
- Create: `src/modules/courses/courses.service.ts`, `courses.repository.ts`, `course-query.service.ts`
- Create: `src/modules/courses/domain/course-state.ts`, `course.types.ts`
- Create: `src/modules/courses/ports/entitlement.port.ts`
- Create: `src/modules/courses/dto/course-create.dto.ts`, `course-update.dto.ts`, `chapter.dto.ts`, `course-response.dto.ts`
- Create: `src/modules/courses/infrastructure/html-sanitizer.ts`
- Test: `tests/unit/courses/course-state.spec.ts`, `tests/api/courses.e2e-spec.ts`, `tests/api/admin-courses.e2e-spec.ts`

**Interfaces:**
- Consumes: upload records and admin/user guards.
- Produces: public `/api/courses`, `/api/courses/:id`, chapter directory and `/api/home/featured`.
- Produces: admin course CRUD, publish/offline/type/chapter/move endpoints and `EntitlementPort`; Task 5 replaces the default deny adapter and owns the protected chapter-content endpoint.

- [ ] **Step 1: Add Course/Chapter models and advanced migration constraints**

Add title lengths, integer price checks, unique `(course_id, order_no)`, status/type enums and optimistic version.

- [ ] **Step 2: Write failing state-machine and field-matrix tests**

Cover draft/published/downlisted edit matrix, first-chapter type lock, chapter type equality, continuous order, sale price not above original price and publication rejection when referenced media is not active.

- [ ] **Step 3: Write failing API and server-time tests**

Assert public APIs return only published summaries, omit body/typeLocked/enrollment count, sanitize HTML and never use client time to decide visibility.

- [ ] **Step 4: Run tests and verify failure**

Run: `npm test -- tests/unit/courses tests/api/courses.e2e-spec.ts tests/api/admin-courses.e2e-spec.ts --runInBand`

Expected: FAIL.

- [ ] **Step 5: Implement course domain, repository and admin commands**

Use optimistic `version`; chapter moves execute in one transaction and return the resulting ordered directory.

- [ ] **Step 6: Implement public query DTOs, HTML sanitation and protected content hook**

Keep entitlement summary lookup behind `EntitlementPort`; the Task 4 default adapter returns no entitlement. Task 5 provides `EntitlementsModule` without importing `CoursesModule`, preventing a Nest module cycle.

- [ ] **Step 7: Verify and commit**

Run: `npm run typecheck && npm test -- tests/unit/courses tests/api/courses.e2e-spec.ts tests/api/admin-courses.e2e-spec.ts --runInBand`

```bash
git add prisma src/modules/courses src/app.module.ts tests/unit/courses tests/api/courses.e2e-spec.ts tests/api/admin-courses.e2e-spec.ts
git commit -m "feat: add course catalog and lifecycle"
```

### Task 5: 学习权益、章节进度与课程收藏

**Files:**
- Modify: `prisma/schema.prisma`, `src/modules/courses/courses.module.ts`
- Create: `src/modules/learning/entitlements.module.ts`, `entitlement.service.ts`, `entitlement.repository.ts`
- Create: `src/modules/learning/learning.module.ts`, `learning.controller.ts`, `learning.service.ts`, `learning.repository.ts`
- Create: `src/modules/learning/favorites.controller.ts`, `favorites.service.ts`
- Create: `src/modules/learning/dto/learning-response.dto.ts`
- Test: `tests/unit/learning/progress.spec.ts`, `tests/api/learning.e2e-spec.ts`, `tests/api/favorites.e2e-spec.ts`

**Interfaces:**
- Consumes: Course/Chapter query interfaces and current user.
- Produces: `EntitlementService.canLearn(userId, courseId): Promise<EntitlementSummary>`.
- Produces: protected chapter-content endpoint, `/api/me/learning`, visit endpoint, `/api/me/favorites` PUT/DELETE/GET.

- [ ] **Step 1: Add entitlement, learning record/visit and favorite models**

Add a migration-backed partial unique constraint for one effective entitlement per `(user_id, course_id)`, plus uniqueness on `(record_id, chapter_id)` and `(user_id, course_id)` favorite.

- [ ] **Step 2: Write failing entitlement and progress tests**

Assert pending group cannot learn, purchased downlisted course remains accessible, repeat visits do not increase progress, future active chapters make a previously completed course incomplete, and archived chapters leave the denominator.

- [ ] **Step 3: Write failing favorite idempotency/API tests**

PUT/DELETE repeated calls must return the same final state and favorites must only contain course summaries.

- [ ] **Step 4: Run tests and verify failure**

Run: `npm test -- tests/unit/learning tests/api/learning.e2e-spec.ts tests/api/favorites.e2e-spec.ts --runInBand`

- [ ] **Step 5: Implement learning and favorites, then bind entitlement interface into CoursesModule**

`EntitlementsModule` depends only on its repository and is imported by CoursesModule; LearningModule imports both CoursesModule and EntitlementsModule. Chapter content authorization must call `EntitlementService`; no controller-side order lookup or circular module import.

- [ ] **Step 6: Verify and commit**

Run: `npm run typecheck && npm test -- tests/unit/learning tests/api/learning.e2e-spec.ts tests/api/favorites.e2e-spec.ts --runInBand`

```bash
git add prisma src/modules/learning src/modules/courses/courses.module.ts tests/unit/learning tests/api/learning.e2e-spec.ts tests/api/favorites.e2e-spec.ts
git commit -m "feat: add course entitlements and progress"
```

### Task 6: 优惠券模板、领取、启停批次与可用性

**Files:**
- Modify: `prisma/schema.prisma`, `src/app.module.ts`
- Create: `src/modules/coupons/coupons.module.ts`, `coupons.controller.ts`, `admin-coupons.controller.ts`
- Create: `src/modules/coupons/coupons.service.ts`, `coupons.repository.ts`, `coupon-policy.ts`
- Create: `src/modules/coupons/dto/coupon-template.dto.ts`, `coupon-response.dto.ts`
- Test: `tests/unit/coupons/coupon-policy.spec.ts`, `tests/integration/coupons/concurrency.spec.ts`, `tests/api/coupons.e2e-spec.ts`

**Interfaces:**
- Consumes: course publication query and server clock.
- Produces: `CouponService.claim`, `reserve/use/restore`, `listUsableForCourse` application methods.
- Produces: admin template endpoints, claimable/usable/user coupon endpoints.

- [ ] **Step 1: Add coupon models, course join table and uniqueness constraints**

Include activation version, user status, order reference and optimistic template version.

- [ ] **Step 2: Write failing policy and fixed-server-time tests**

Cover positive integer amount, date interval, published applicable courses, one coupon per order, price floor zero, expiry based on server time and disabled-template rejection.

- [ ] **Step 3: Write failing concurrent claim and disable propagation tests**

Two simultaneous claims create one record, including when the client sends different idempotency keys; Task 7's shared idempotency layer later adds same-key response replay to the claim endpoint. Disable atomically invalidates `unused/restored`; re-enable increments activation version and permits a new claim.

- [ ] **Step 4: Run tests and verify failure**

Run: `npm test -- tests/unit/coupons tests/integration/coupons tests/api/coupons.e2e-spec.ts --runInBand`

- [ ] **Step 5: Implement templates, activation batches, claim and transaction-facing coupon operations**

Do not expose raw repository mutation to OrdersModule; export application methods that require a Prisma transaction client.

- [ ] **Step 6: Verify and commit**

Run: `npm run typecheck && npm test -- tests/unit/coupons tests/integration/coupons tests/api/coupons.e2e-spec.ts --runInBand`

```bash
git add prisma src/modules/coupons src/app.module.ts tests/unit/coupons tests/integration/coupons tests/api/coupons.e2e-spec.ts
git commit -m "feat: add transactional coupons"
```

### Task 7: 报价、订单、幂等、模拟支付与权益授予

**Files:**
- Modify: `prisma/schema.prisma`, `src/app.module.ts`
- Create: `src/core/idempotency/idempotency.module.ts`, `idempotency.service.ts`, `idempotency.interceptor.ts`
- Create: `src/modules/orders/orders.module.ts`, `orders.controller.ts`, `orders.service.ts`, `orders.repository.ts`
- Create: `src/modules/orders/pricing.service.ts`, `order-state.ts`
- Create: `src/modules/orders/dto/quote.dto.ts`, `create-order.dto.ts`, `order-response.dto.ts`
- Create: `src/queues/pending-order-cleanup.processor.ts`
- Test: `tests/unit/orders/pricing.spec.ts`, `tests/integration/orders/transaction.spec.ts`, `tests/concurrency/orders/idempotency.spec.ts`, `tests/api/orders.e2e-spec.ts`

**Interfaces:**
- Consumes: course prices, coupon transaction methods and entitlement grant method.
- Produces: regular-purchase `POST /api/orders/quotes`, `POST /api/orders`, `POST /api/payments/:id/simulate`, `GET /api/me/orders`; Task 8 extends quote support for promotion kinds.
- Produces: `IdempotencyService.execute<T>(scope, userId, key, requestHash, work): Promise<T>`.
- Produces: transaction-only hooks for PromotionsModule to atomically create paid promotion orders.

- [ ] **Step 1: Add quote, order, event and idempotency models**

Store all price snapshots, expiry/consumption, `groupId`, response replay data and unique `(scope, user_id, key)`.

- [ ] **Step 2: Write failing pricing and quote tests**

Assert server-selected regular sale price, one coupon, `max(0, currentPrice-discount)`, 10-minute quote and rejection of client-supplied amount. Promotion-price quote cases are added in Task 8 after promotion tables exist.

- [ ] **Step 3: Write failing transaction and rollback tests**

Use real PostgreSQL to fail after coupon use; assert no order, quote consumption or coupon mutation remains. Assert transaction code only receives/uses the Prisma transaction client.

- [ ] **Step 4: Write Review Focus idempotency tests**

Same key/same request returns the original order, including after a client timeout and retry; same key/different request hash returns 409; two concurrent calls with the same key execute one business write and replay its result. Two calls with different keys for the same user and course must still create at most one valid purchase, with no duplicate coupon use or entitlement grant.
Add a high-risk commerce rate-limit test and assert rejected requests do not create idempotency or order records.

- [ ] **Step 5: Write failing 0-yuan and pending-expiry API tests**

0-yuan creation returns `paid` and entitlement in one call; positive order needs simulate endpoint; 15-minute expiry cancels unpaid order and restores coupon.

- [ ] **Step 6: Run tests and verify failure**

Run: `npm test -- tests/unit/orders tests/integration/orders tests/concurrency/orders tests/api/orders.e2e-spec.ts --runInBand`

- [ ] **Step 7: Implement pricing, quotes, idempotency, ordinary orders and simulated payment**

Use database unique constraints and transactions in addition to idempotency response replay. Scope idempotency records by operation and user; serialize concurrent requests for one key, compare request hashes, and persist the result for replay. Treat business uniqueness violations from different keys as a controlled conflict without repeating stock, coupon or entitlement changes. Record every state transition in `order_events`.

- [ ] **Step 8: Implement pending-order cleanup as a database-idempotent BullMQ job**

The job accepts a cursor, locks eligible orders in batches and can run twice safely.

- [ ] **Step 9: Verify and commit**

Run: `npm run typecheck && npm test -- tests/unit/orders tests/integration/orders tests/concurrency/orders tests/api/orders.e2e-spec.ts --runInBand`

```bash
git add prisma src/core/idempotency src/modules/orders src/queues tests/unit/orders tests/integration/orders tests/concurrency/orders tests/api/orders.e2e-spec.ts
git commit -m "feat: add idempotent order workflow"
```

### Task 8: 拼团、团组结算与秒杀库存

**Files:**
- Modify: `prisma/schema.prisma`, `src/app.module.ts`, `src/worker.ts`
- Create: `src/modules/promotions/promotions.module.ts`, `promotions.controller.ts`, `admin-promotions.controller.ts`
- Create: `src/modules/promotions/promotions.service.ts`, `promotions.repository.ts`, `promotion-state.ts`
- Create: `src/modules/promotions/group-buy.service.ts`, `seckill.service.ts`, `settlement.service.ts`
- Create: `src/core/database/promotion-locks.repository.ts`
- Create: `src/queues/group-settlement.processor.ts`, `src/queues/schedulers.ts`
- Test: `tests/unit/promotions/promotion-state.spec.ts`, `tests/integration/promotions/overlap.spec.ts`, `tests/concurrency/promotions/seckill.spec.ts`, `tests/concurrency/promotions/group-buy.spec.ts`, `tests/api/promotions.e2e-spec.ts`

**Interfaces:**
- Consumes: promotion-order transaction hooks, coupon transaction methods, entitlement grant and BullMQ.
- Produces: admin activity APIs, public lists/details, start group, join group and seckill purchase APIs.
- Produces: `SettlementService.settleExpiredGroups(batchSize, cursor): Promise<SettlementResult>`.

- [ ] **Step 1: Add promotion/rule/group/member models and advanced SQL migration**

Add status/version checks, unique participation and PostgreSQL exclusion constraint preventing all overlapping activities for one course.

- [ ] **Step 2: Write failing lifecycle, visibility and client-clock tests**

Only upcoming activities are editable/cancellable; downlisting hides but does not alter dates; republishing restores visibility; server time controls state.

- [ ] **Step 3: Write failing atomic group tests**

Cover start/join, paid member count, `groupId` quote match, no capacity reservation, full-group 409 with untouched coupon, target-size success granting all entitlements and one participation per activity.

Add quote tests proving `purchaseKind=group-buy/seckill` reads the server activity price, verifies activity state with server time and rejects mismatched `promotionId/groupId`; OrdersModule reads promotion pricing through a query-only Prisma repository and does not import PromotionsModule, avoiding a module cycle.

- [ ] **Step 4: Write failing concurrent seckill tests**

Launch requests beyond stock; assert exactly `totalStock` paid orders, remaining stock zero, no negative stock, no duplicate user order and rejected requests leave coupons unused. Repeat one user's purchase with the same key and with different keys; assert both paths produce at most one paid order and one stock decrement.

- [ ] **Step 5: Write BullMQ-loss recovery test from Review Focus**

Create expired forming groups without queue jobs, run the periodic PostgreSQL scan twice, and assert one refund and one coupon restoration per member.

- [ ] **Step 6: Run tests and verify failure**

Run: `npm test -- tests/unit/promotions tests/integration/promotions tests/concurrency/promotions tests/api/promotions.e2e-spec.ts --runInBand`

- [ ] **Step 7: Implement activity state, overlap lock, group and seckill transactions**

Use advisory lock/exclusion constraint for creation, `FOR UPDATE` for group join and conditional decrement for stock. Promotion endpoints atomically consume quote, create order, simulate pay and apply side effects.

- [ ] **Step 8: Implement scheduled settlement with `FOR UPDATE SKIP LOCKED`**

Terminal checks make repeated and parallel Worker execution safe.

- [ ] **Step 9: Verify and commit**

Run: `npm run typecheck && npm test -- tests/unit/promotions tests/integration/promotions tests/concurrency/promotions tests/api/promotions.e2e-spec.ts --runInBand`

```bash
git add prisma src/modules/promotions src/core/database/promotion-locks.repository.ts src/queues src/worker.ts tests/unit/promotions tests/integration/promotions tests/concurrency/promotions tests/api/promotions.e2e-spec.ts
git commit -m "feat: add group buy and seckill transactions"
```

### Task 9: 题库、考试快照、答案保存与唯一交卷

**Files:**
- Modify: `prisma/schema.prisma`, `src/app.module.ts`, `src/worker.ts`
- Create: `src/modules/exams/exams.module.ts`, `admin-questions.controller.ts`, `admin-exams.controller.ts`, `exams.controller.ts`
- Create: `src/modules/exams/questions.service.ts`, `exams.service.ts`, `attempts.service.ts`, `grading.service.ts`, `exams.repository.ts`
- Create: `src/modules/exams/domain/question-policy.ts`, `exam-state.ts`
- Create: `src/queues/exam-submission.processor.ts`
- Test: `tests/unit/exams/question-policy.spec.ts`, `grading.spec.ts`, `tests/integration/exams/snapshot.spec.ts`, `tests/concurrency/exams/submission.spec.ts`, `tests/api/exams.e2e-spec.ts`

**Interfaces:**
- Consumes: current user, server clock, BullMQ scheduler and Prisma transaction helpers.
- Produces: admin questions/exams APIs, published exam list/detail, start attempt, PUT answer, submit attempt and result APIs.
- Produces: `GradingService.grade(snapshot, savedAnswers): GradeResult`.

- [ ] **Step 1: Add question, snapshot, attempt and answer models**

Include unique `(exam_id, user_id)`, `(attempt_id, question_snapshot_id)`, deadline, submit source and immutable snapshot fields.

- [ ] **Step 2: Write failing validation and grading tests**

Cover 2–6 options, one correct for single choice, at least two for multi, fixed score, exact-set multi scoring, total sum and pass score bounds.

- [ ] **Step 3: Write failing snapshot and answer-save tests**

Publishing copies question/option/answer/explanation/score; later bank edits do not change snapshot. Repeated PUT overwrites the saved choice before deadline and rejects after deadline.

- [ ] **Step 4: Write manual-versus-timeout race and queue-loss recovery tests**

Manual submit and Worker submit run concurrently; assert one terminal attempt. Repeated manual submissions, including requests with different idempotency keys, must not create a second result or grade twice. Delete the scheduled job, run PostgreSQL overdue scan, and assert saved answers are graded once; unsaved questions score zero.

- [ ] **Step 5: Run tests and verify failure**

Run: `npm test -- tests/unit/exams tests/integration/exams tests/concurrency/exams tests/api/exams.e2e-spec.ts --runInBand`

- [ ] **Step 6: Implement question/exam authoring, immutable publication and attempt lifecycle**

Submit can include a final answer batch; merge and grade it in the same transaction that moves attempt to terminal state.

- [ ] **Step 7: Implement periodic timeout submission**

Use server/database time only; scan and process with locks so Redis task loss is recoverable.

- [ ] **Step 8: Verify and commit**

Run: `npm run typecheck && npm test -- tests/unit/exams tests/integration/exams tests/concurrency/exams tests/api/exams.e2e-spec.ts --runInBand`

```bash
git add prisma src/modules/exams src/queues/exam-submission.processor.ts src/worker.ts tests/unit/exams tests/integration/exams tests/concurrency/exams tests/api/exams.e2e-spec.ts
git commit -m "feat: add exam snapshots and grading"
```

### Task 10: 学习社区、两层回复与屏蔽词

**Files:**
- Modify: `prisma/schema.prisma`, `src/app.module.ts`
- Create: `src/modules/community/community.module.ts`, `community.controller.ts`, `admin-blocked-words.controller.ts`
- Create: `src/modules/community/community.service.ts`, `community.repository.ts`, `blocked-words.service.ts`
- Create: `src/modules/community/dto/post.dto.ts`, `comment.dto.ts`, `blocked-word.dto.ts`
- Test: `tests/unit/community/blocked-words.spec.ts`, `tests/integration/community/cascade.spec.ts`, `tests/api/community.e2e-spec.ts`

**Interfaces:**
- Consumes: current user, optional image upload and role/resource guards.
- Produces: public post list/detail, authenticated create/comment/reply/delete, current-user posts and admin blocked-word APIs.

- [ ] **Step 1: Add post/comment/reply/blocked-word models and cascade constraints**

Root comment deletion cascades replies; deleting one reply leaves siblings; blocked normalized word is unique.

- [ ] **Step 2: Write failing blocked-word tests**

Assert contains matching, English case-insensitivity, every hit returned, disabled words ignored, and enforcement over posts/comments/replies.

- [ ] **Step 3: Write failing ownership, guest-read and cascade tests**

Guest can read but receives 401 on mutation; user deletes only own content; root delete removes all replies; reply delete preserves siblings; posts have no title/category.

- [ ] **Step 4: Run tests and verify failure**

Run: `npm test -- tests/unit/community tests/integration/community tests/api/community.e2e-spec.ts --runInBand`

- [ ] **Step 5: Implement community queries, physical deletion transactions and blocked-word admin**

Return `canDelete` from server authorization and never trust a client-supplied author ID.

- [ ] **Step 6: Verify and commit**

Run: `npm run typecheck && npm test -- tests/unit/community tests/integration/community tests/api/community.e2e-spec.ts --runInBand`

```bash
git add prisma src/modules/community src/app.module.ts tests/unit/community tests/integration/community tests/api/community.e2e-spec.ts
git commit -m "feat: add moderated learning community"
```

### Task 11: 首页、用户中心聚合、缓存与接口契约

**Files:**
- Modify: `src/modules/users/users.controller.ts`, `src/modules/courses/course-query.service.ts`, `src/app.module.ts`
- Create: `src/modules/users/overview.service.ts`, `src/modules/home/home.module.ts`, `home.controller.ts`, `home.service.ts`
- Create: `src/core/redis/cache.service.ts`, `src/common/interceptors/server-time.interceptor.ts`
- Create: `scripts/export-openapi.ts`
- Test: `tests/api/home.e2e-spec.ts`, `tests/api/user-overview.e2e-spec.ts`, `tests/contract/openapi.spec.ts`, `tests/integration/cache-invalidation.spec.ts`

**Interfaces:**
- Consumes: read/query services from Courses, Promotions, Learning, Orders, Coupons, Exams and Community.
- Produces: `/api/home/featured`, `/api/home/promotions`, `/api/me/overview` and final paged user-center queries.
- Produces: generated `openapi.json` for frontend contract checks.

- [ ] **Step 1: Write failing aggregation and pagination tests**

Assert only current-user counts/data, uniform `{ items, page, pageSize, total }`, no N+1 query explosion and no cross-user leakage.

- [ ] **Step 2: Write failing cache invalidation tests**

Public course/activity cache expires in 30–60 seconds and is invalidated after publish/offline/activity change; Redis failure falls back to PostgreSQL rather than returning 500.

- [ ] **Step 3: Write OpenAPI contract tests**

Assert camelCase, integer-cent fields, UTC timestamps, required enums, standard error schema, idempotency header and the endpoint families required by the frontend documents.

- [ ] **Step 4: Run tests and verify failure**

Run: `npm test -- tests/api/home.e2e-spec.ts tests/api/user-overview.e2e-spec.ts tests/contract/openapi.spec.ts tests/integration/cache-invalidation.spec.ts --runInBand`

- [ ] **Step 5: Implement query aggregation, short cache and server-time response support**

Do not cache entitlements, stock, usable coupons or attempts as authorization facts.

- [ ] **Step 6: Export and inspect OpenAPI**

Run: `npm run openapi:export && npm run typecheck && npm test -- tests/api/home.e2e-spec.ts tests/api/user-overview.e2e-spec.ts tests/contract/openapi.spec.ts tests/integration/cache-invalidation.spec.ts --runInBand`

Expected: `openapi.json` is deterministic and tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/modules/home src/modules/users src/modules/courses src/core/redis src/common/interceptors scripts tests/api tests/contract tests/integration/cache-invalidation.spec.ts openapi.json
git commit -m "feat: add user aggregates and API contract"
```

### Task 12: 演示种子、跨领域 E2E、部署与最终验证

**Files:**
- Create: `prisma/seed.ts`
- Modify: `package.json`, `docker-compose.yml`
- Create: `src/seed/demo-seed.ts`, `tests/fixtures/ids.ts`
- Create: `tests/e2e/auth-purchase.e2e-spec.ts`, `promotion.e2e-spec.ts`, `exam.e2e-spec.ts`, `community.e2e-spec.ts`, `media.e2e-spec.ts`
- Create: `Dockerfile`, `docker-compose.prod.example.yml`, `nginx/default.conf`
- Create: `README.md`, `docs/operations/backup-restore.md`, `docs/operations/runbook.md`
- Create: `.github/workflows/ci.yml` when GitHub Actions is the selected CI; otherwise create the equivalent repository CI file.

**Interfaces:**
- Consumes: every module and migration from Tasks 1–11.
- Produces: deterministic demo environment, deployable API/Worker images, persistent upload volume, backup/restore instructions and complete verification suite.

- [ ] **Step 1: Write failing deterministic seed tests**

Assert stable UUIDs for admin/user and representative records, all required display states exist, passwords are Argon2 hashes, and rerun without `--reset` refuses non-empty data.

- [ ] **Step 2: Implement transactional `npm run seed:demo`**

Seed admin/user, draft/published/downlisted courses, chapters, active media metadata, coupons, activities, groups, questions, exams, posts and blocked words. Permit destructive reset only outside production with explicit flag.

- [ ] **Step 3: Write and run cross-domain E2E flows**

Cover login redirect contract, claim coupon → quote → purchase → entitlement → visit all chapters, group success/refund, seckill stock, saved exam answers with timeout, blocked community content and protected media.

Run: `npm test -- tests/e2e --runInBand`

Expected before final integration: at least one failing assertion per missing wiring; after wiring: PASS.

- [ ] **Step 4: Add production containers and Nginx protected-file configuration**

API and Worker use the same image with different commands; `uploadFiles` is a persistent volume; Nginx internal alias supports Range; health checks use live/ready endpoints.

- [ ] **Step 5: Add backup/restore and observability runbooks**

Document a consistent PostgreSQL + upload volume recovery point, daily incremental/periodic full backup, restore drill, disk/inode alert, queue lag, settlement lag and failed-media alerts.

- [ ] **Step 6: Run migration-from-empty and production-image smoke tests**

Run: `docker compose down -v`, then `docker compose up -d postgres redis`, `npm run migrate:deploy`, `npm run seed:demo`, `npm run build`, and start API/Worker from the built output.

Expected: clean database reaches latest migration, seed succeeds once, readiness is 200 and Worker connects.

- [ ] **Step 7: Run complete verification**

Run: `npm run format:check && npm run lint && npm run typecheck && npm test -- --runInBand && npm run test:e2e && npm run build`

Expected: all commands exit 0; no files are written outside the test upload root during tests.

- [ ] **Step 8: Verify scope and security manually**

Confirm Swagger has no plaintext password field or internal path, API logs redact tokens/cookies, production has no seed/reset route, `uploadFiles` is not a public static root, and no excluded product feature appears.

- [ ] **Step 9: Commit final delivery**

```bash
git add prisma package.json package-lock.json docker-compose.yml Dockerfile docker-compose.prod.example.yml nginx src/seed tests/e2e tests/fixtures README.md docs/operations .github
git commit -m "test: verify complete education backend"
```

## Final Verification

- [ ] Every endpoint family in `frontend/docs/接口接入改造清单.md` maps to a real Controller and OpenAPI operation.
- [ ] Every state transition and business invariant in the approved design has a unit, integration, concurrency or E2E test.
- [ ] Rapid repeated submissions are covered end to end: same-key replay, same-key/different-body 409, and different-key duplicates constrained by business uniqueness without repeated side effects.
- [ ] `rg -n "PrismaService|@prisma/client" src/modules -g "*.controller.ts"` returns no matches.
- [ ] `rg -n "currentPrice|paidAmount" src/modules -g "*request*.ts"` confirms clients cannot submit monetary outcomes.
- [ ] Prisma migrations apply to an empty database and contain reviewed SQL for exclusion/partial constraints.
- [ ] Redis can be restarted without losing recoverability of overdue groups/exams.
- [ ] Upload paths remain inside `UPLOAD_ROOT` and protected media requires entitlement.
- [ ] `npm run format:check && npm run lint && npm run typecheck && npm test -- --runInBand && npm run test:e2e && npm run build` exits 0.

