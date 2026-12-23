# 前后端 API 联调与契约清单

本页对应 [API 对接计划 Task 1](../superpowers/plans/2026-12-03-frontend-backend-api-integration.md)。契约源为 `backend/openapi.json`、控制器和响应构造器；修改控制器后在 `backend` 目录运行 `npm run openapi:export`。金额字段为整数分，时间为 UTC ISO 8601，前端展示时再转上海时间。

## 本地联调

1. 使用 Node.js 26.15.1。在 PowerShell 先运行 `$env:PATH = 'D:\nvm\v26.15.1;' + $env:PATH`。
2. 复制 `backend/.env.example` 到 `backend/.env`，设置 `DATABASE_URL`、`REDIS_URL`、至少 32 字符的 `JWT_SECRET`、`UPLOAD_ROOT`。Docker Compose 示例的数据库账号为 `education/education`，需将示例 URL 中的账号与密码改为相同值。前端开发服务默认 `http://localhost:5173`，因此 `CORS_ORIGIN=http://localhost:5173`；运行 Playwright 时改为精确的 `http://127.0.0.1:4173`，不要混用 localhost 与 127.0.0.1。不要在文档或代码中写入实际密钥。
3. 在 `backend` 目录运行 `docker compose up -d postgres redis`、`npm ci`、`npm run prisma:generate`、`npm run migrate:deploy`。仅在可丢弃的开发库首次需要演示账号时运行 `npm run seed:demo`；不要对开发或生产数据运行 `--reset`。
4. 分别运行 `npm run start:dev` 和 `npm run start:worker`。检查 `http://127.0.0.1:3000/health/ready` 返回成功，再在 `frontend` 目录运行 `npm ci`、`npm run dev`。前端向 `/api/...` 发相对路径请求，Vite 默认代理到 `http://127.0.0.1:3000`；后端地址不同时设置 `VITE_API_PROXY_TARGET`。浏览器应只看到前端同源请求。
5. Playwright 的前端地址固定为 `http://127.0.0.1:4173`。运行其 API 场景前，让测试后端的 `CORS_ORIGIN` 使用该精确 Origin，且在独立测试环境中运行。后端 E2E 需要单独的 PostgreSQL、Redis、上传目录；`E2E_DATABASE_URL` 和 `TEST_DATABASE_URL` 应指向同一专用测试库，`REDIS_URL` 和 `E2E_REDIS_URL` 指向专用测试 Redis，绝不能指向开发或生产实例。

若 Docker 镜像暂时不可用，可连接已有的本地 PostgreSQL 和 Redis，以本地 Nest 开发进程运行 API 与 Worker。`/health/ready` 未通过时停止真实接口联调，只运行离线单元和契约测试。

## 生产入口

前端静态资源和后端 `/api` 应经同一个 HTTPS Origin 提供，并将生产 `CORS_ORIGIN` 设置为该精确 Origin；refresh/logout 的 Origin 守卫依赖它。反向代理须将 `/api` 转到 Nest，非 `/api` 的前端路由回退到 `index.html`，但不得将 `/api` 的 404 回退成前端页面。保留 `/health/ready` 探针、Worker 进程以及 API 和 Worker 共享的上传卷。refresh token 是 `HttpOnly; SameSite=Lax; Path=/api/auth` Cookie，生产环境带 `Secure`；反向代理需转发 Cookie、`Authorization`、`Idempotency-Key` 和 `If-Match`。受保护媒体由鉴权 API 提供，不能把上传目录作为公开静态目录。

## 契约约定

`公开`表示可不带令牌；`可选`表示令牌存在时用于用户状态；`Bearer`表示需要 access token；`管理员`表示 Bearer 加 admin 角色。认证 refresh/logout 使用 HttpOnly Cookie 和 Origin 检查。一般请求体为 JSON；上传端点为 multipart，媒体/文件下载为二进制。列表使用 `page`/`pageSize`（默认 1/20）与特定筛选参数；返回 `{ items, page, pageSize, total }` 的接口在下表记为 `Page`。除显式 204 外，POST 默认 201、GET/PATCH/PUT/DELETE 默认 200。

统一错误 JSON 为 `{ code, message, requestId, fieldErrors?, hitWords? }`。常见状态：400 路径或版本格式错误、401 未登录/令牌无效、403 角色或资源权限不足、404 资源不存在、409 冲突、422 验证失败或缺幂等键、428 缺少 `If-Match`、429 限流、503 依赖不可用。错误码以各服务抛出的 `code` 为准；未显式指定时由异常过滤器按 HTTP 状态生成。OpenAPI 的 `default` 响应引用 `ApiErrorDto`，并不表示每个操作都会产生所有错误状态。

关键字段：登录/刷新返回 `{ accessToken, user }`，`user` 仅含公开资料，不含密码或 refresh token；公开课程列表项不含章节，详情包含章节目录及 `entitlement`；报价 `QuoteResponseDto.id` 是下单时的 `quoteId`，含 `expiresAt`、整数分金额及后端枚举 `group_buy`；订单返回 `status` 与金额，0 元可直接为 `paid`；交卷返回 attempt 结果、题目快照、成绩与 `serverTime`。后台课程写入以详情的 `version` 设置 `If-Match`，未传返回 428，版本冲突按服务端错误处理。`/api/orders` 和支付等幂等写入需要 `Idempotency-Key`。

## 端点清单

下表的请求/响应列来自导出的 OpenAPI。`未声明`表示当前控制器没有具体响应模型注解，调用方在对应领域任务中还需对照 Service/DTO 核实字段；不能据此假定返回空对象。缺少的点赞、普通用户上传、管理汇总端点分别在计划 Task 7、5、14 新增，当前不可调用。

| 端点 | 方法 | 鉴权 | 请求体 | 成功状态与响应 | 分页/其他参数 |
| --- | --- | --- | --- | --- | --- |
| /api/auth/register | POST | 公开 | RegisterDto | 201 PublicUserDto | — |
| /api/auth/login | POST | 公开 | LoginDto | 200 AuthSessionDto | — |
| /api/auth/refresh | POST | Cookie + Origin | — | 200 AuthSessionDto | — |
| /api/auth/logout | POST | Cookie + Origin | — | 204 无内容 | — |
| /api/me/overview | GET | Bearer | — | 200 OverviewDto | — |
| /api/me | GET | Bearer | — | 200 未声明 | — |
| /api/me/profile | PATCH | Bearer | ProfileDto | 200 未声明 | — |
| /api/me/password | POST | Bearer | PasswordDto | 204 无内容 | — |
| /api/admin/uploads/images | POST | 管理员 | — | 201 未声明 | — |
| /api/admin/uploads/media | POST | 管理员 | — | 201 未声明 | — |
| /api/admin/uploads/{id} | GET | 管理员 | — | 200 未声明 | id* |
| /api/files/{id} | GET | 公开 | — | 200 未声明 | id* |
| /api/courses | GET | 公开 | — | 200 CoursePageDto | keyword, page, pageSize |
| /api/courses/{id} | GET | 可选 | — | 200 CourseDetailDto | id*, authorization* |
| /api/admin/courses | GET | 管理员 | — | 200 AdminCoursePageDto | keyword, page, pageSize |
| /api/admin/courses | POST | 管理员 | CourseCreateDto | 201 未声明 | — |
| /api/admin/courses/{id} | GET | 管理员 | — | 200 AdminCourseDto | id* |
| /api/admin/courses/{id} | PATCH | 管理员 | CourseUpdateDto | 200 AdminCourseDto | id*, If-Match* |
| /api/admin/courses/{id}/type | POST | 管理员 | CourseTypeDto | 201 未声明 | id*, If-Match* |
| /api/admin/courses/{id}/publish | POST | 管理员 | — | 201 未声明 | id*, If-Match* |
| /api/admin/courses/{id}/offline | POST | 管理员 | — | 201 未声明 | id*, If-Match* |
| /api/admin/courses/{id}/chapters | POST | 管理员 | ChapterCreateDto | 201 未声明 | id*, If-Match* |
| /api/admin/courses/{id}/chapters/{chapterId} | PATCH | 管理员 | ChapterUpdateDto | 200 未声明 | id*, chapterId*, If-Match* |
| /api/admin/courses/{id}/chapters/{chapterId} | DELETE | 管理员 | — | 200 未声明 | id*, chapterId*, If-Match* |
| /api/admin/courses/{id}/chapters/{chapterId}/moves | POST | 管理员 | ChapterMoveDto | 201 未声明 | id*, chapterId*, If-Match* |
| /api/courses/{courseId}/chapters/{chapterId} | GET | Bearer | — | 200 未声明 | courseId*, chapterId* |
| /api/courses/{courseId}/chapters/{chapterId}/media | GET | Bearer | — | 200 未声明 | courseId*, chapterId* |
| /api/me/learning/{courseId}/chapters/{chapterId}/visit | POST | Bearer | — | 201 未声明 | courseId*, chapterId* |
| /api/me/learning | GET | Bearer | — | 200 未声明 | — |
| /api/me/favorites | GET | Bearer | — | 200 未声明 | — |
| /api/me/favorites/{courseId} | PUT | Bearer | — | 200 未声明 | courseId* |
| /api/me/favorites/{courseId} | DELETE | Bearer | — | 200 未声明 | courseId* |
| /api/courses/{id}/claimable-coupons | GET | 公开 | — | 200 未声明 | id* |
| /api/me/coupons | POST | Bearer | ClaimCouponDto | 201 未声明 | — |
| /api/me/coupons | GET | Bearer | — | 200 未声明 | — |
| /api/orders/usable-coupons | GET | Bearer | — | 200 未声明 | — |
| /api/admin/coupon-templates | GET | 管理员 | — | 200 未声明 | — |
| /api/admin/coupon-templates | POST | 管理员 | CouponTemplateCreateDto | 201 未声明 | — |
| /api/admin/coupon-templates/{id} | GET | 管理员 | — | 200 未声明 | id* |
| /api/admin/coupon-templates/{id} | PATCH | 管理员 | CouponTemplateUpdateDto | 200 未声明 | id* |
| /api/admin/coupon-templates/{id}/enable | POST | 管理员 | — | 201 未声明 | id* |
| /api/admin/coupon-templates/{id}/disable | POST | 管理员 | — | 201 未声明 | id* |
| /api/orders/quotes | POST | Bearer | QuoteDto | 201 QuoteResponseDto | — |
| /api/orders | POST | Bearer | CreateOrderDto | 201 OrderResponseDto | Idempotency-Key* |
| /api/payments/{id}/simulate | POST | Bearer | — | 201 OrderResponseDto | id*, Idempotency-Key* |
| /api/me/orders | GET | Bearer | — | 200 未声明 | — |
| /api/group-buys | GET | 公开 | — | 200 未声明 | — |
| /api/group-buys/{id} | GET | 公开 | — | 200 未声明 | id* |
| /api/seckills | GET | 公开 | — | 200 未声明 | — |
| /api/seckills/{id} | GET | 公开 | — | 200 未声明 | id* |
| /api/group-buys/{id}/groups | POST | Bearer | PromotionPurchaseDto | 201 未声明 | id*, Idempotency-Key* |
| /api/groups/{id}/join | POST | Bearer | PromotionPurchaseDto | 201 未声明 | id*, Idempotency-Key* |
| /api/seckills/{id}/purchase | POST | Bearer | PromotionPurchaseDto | 201 未声明 | id*, Idempotency-Key* |
| /api/admin/promotions | GET | 管理员 | — | 200 未声明 | — |
| /api/admin/promotions | POST | 管理员 | PromotionInputDto | 201 未声明 | — |
| /api/admin/promotions/{id} | PATCH | 管理员 | PromotionUpdateDto | 200 未声明 | id* |
| /api/admin/promotions/{id}/downlist | POST | 管理员 | PromotionVersionDto | 201 未声明 | id* |
| /api/admin/promotions/{id}/publish | POST | 管理员 | PromotionVersionDto | 201 未声明 | id* |
| /api/admin/promotions/{id}/cancel | POST | 管理员 | PromotionVersionDto | 201 未声明 | id* |
| /api/admin/questions | GET | 管理员 | — | 200 未声明 | — |
| /api/admin/questions | POST | 管理员 | QuestionCreateDto | 201 未声明 | — |
| /api/admin/questions/{id} | GET | 管理员 | — | 200 未声明 | id* |
| /api/admin/questions/{id} | PATCH | 管理员 | QuestionUpdateDto | 200 未声明 | id* |
| /api/admin/exams | GET | 管理员 | — | 200 未声明 | — |
| /api/admin/exams | POST | 管理员 | ExamCreateDto | 201 未声明 | — |
| /api/admin/exams/{id} | GET | 管理员 | — | 200 未声明 | id* |
| /api/admin/exams/{id} | PATCH | 管理员 | ExamCreateDto | 200 未声明 | id* |
| /api/admin/exams/{id}/publish | POST | 管理员 | — | 201 未声明 | id* |
| /api/exams | GET | 可选 | — | 200 未声明 | authorization* |
| /api/exams/{id} | GET | 可选 | — | 200 未声明 | id*, authorization* |
| /api/exams/{id}/attempts | POST | Bearer | — | 201 未声明 | id* |
| /api/attempts/{id}/answers/{questionSnapshotId} | PUT | Bearer | SaveAnswerDto | 200 未声明 | id*, questionSnapshotId* |
| /api/attempts/{id}/submit | POST | Bearer | SubmitDto | 201 AttemptResultDto | id* |
| /api/me/exam-attempts | GET | Bearer | — | 200 未声明 | — |
| /api/exam-attempts/{id} | GET | Bearer | — | 200 未声明 | id* |
| /api/community/posts | GET | 公开 | — | 200 未声明 | authorization* |
| /api/community/posts | POST | Bearer | PostDto | 201 未声明 | — |
| /api/community/posts/{id} | GET | 公开 | — | 200 未声明 | id*, authorization* |
| /api/community/posts/{id} | DELETE | Bearer | — | 200 未声明 | id* |
| /api/me/posts | GET | Bearer | — | 200 未声明 | — |
| /api/community/posts/{id}/comments | POST | Bearer | CommentDto | 201 未声明 | id* |
| /api/community/comments/{id} | DELETE | Bearer | — | 200 未声明 | id* |
| /api/community/comments/{id}/replies | POST | Bearer | ReplyDto | 201 未声明 | id* |
| /api/community/replies/{id} | DELETE | Bearer | — | 200 未声明 | id* |
| /api/admin/blocked-words | GET | 管理员 | — | 200 未声明 | — |
| /api/admin/blocked-words | POST | 管理员 | BlockedWordDto | 201 未声明 | — |
| /api/admin/blocked-words/{id} | PATCH | 管理员 | UpdateBlockedWordDto | 200 未声明 | id* |
| /api/admin/blocked-words/{id} | DELETE | 管理员 | — | 200 未声明 | id* |
| /api/home/featured | GET | 公开 | — | 200 Array | — |
| /api/home/promotions | GET | 公开 | — | 200 HomePromotionsDto | — |

`*` 为导出文件标记的必填参数。`authorization` 在公开课程详情、考试与社区 GET 中实际可省略，控制器会在有令牌时使用它；OpenAPI 由 `@Headers` 推导的必填标记不能作为强制登录依据。上传与二进制响应目前没有完整的 OpenAPI 内容类型注解，应按控制器的 multipart 和流式响应实现消费。

## 领域错误码与后续核实点

| 领域 | 已核实的典型错误码 | 处理要点 |
| --- | --- | --- |
| 身份与用户 | `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN`, `EMAIL_IN_USE`, `INVALID_PASSWORD`, `RATE_LIMITED` | 401 清除内存令牌；刷新失败回登录。 |
| 课程与学习 | `COURSE_NOT_FOUND`, `CHAPTER_NOT_FOUND`, `LEARNING_FORBIDDEN`, `COURSE_VERSION_REQUIRED`, `COURSE_VERSION_CONFLICT`, `INVALID_COURSE_VERSION` | 管理写入带 `If-Match`；未购课程媒体拒绝。 |
| 订单与活动 | `QUOTE_NOT_USABLE`, `COURSE_ALREADY_OWNED`, `COUPON_NOT_USABLE`, `IDEMPOTENCY_KEY_REQUIRED`, `ORDER_NOT_PAYABLE`, `ORDER_EXPIRED`, `PROMOTION_NOT_ACTIVE`, `GROUP_NOT_JOINABLE`, `SECKILL_SOLD_OUT` | 409 后重读服务端状态；超时重试复用同一 key。 |
| 优惠券 | `COUPON_NOT_CLAIMABLE`, `COUPON_EXHAUSTED`, `COUPON_VERSION_REQUIRED`, `COUPON_TEMPLATE_VERSION_CONFLICT` | 金额与可用性由服务端判定。 |
| 上传与社区 | `FILE_REQUIRED`, `UPLOAD_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `FILE_ACCESS_DENIED`, `BLOCKED_WORDS` | `BLOCKED_WORDS` 可带 `hitWords`。 |

下表中标为 `未声明` 的响应是本次盘点发现的契约债务。对应领域接入前应补具体响应 DTO/注解和契约测试；尤其是用户资料、上传、学习、收藏、优惠券、活动、考试列表、社区和管理域。请求 DTO 已在 OpenAPI 中出现的字段可以先核对，但没有注解的输出字段不能凭前端 Mock 猜测。`/api/admin/courses/{id}` 的 PATCH 已单独声明 428；其他课程写入同样调用 `expectedVersion`，应在管理课程任务补全状态注解。`/api/attempts/{id}/submit` 当前并不要求 `Idempotency-Key`，重复交卷由服务端终态处理，不能将该头写成已实现契约。
