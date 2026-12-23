# 知序课堂后端设计

## 1. 设计意图

本设计为“知序课堂”现有 Vue 3 前端提供一套可生产化演进的 Node.js + TypeScript 后端。后端承担真实的身份鉴权、权限控制、价格计算、订单与优惠券事务、拼团结算、秒杀库存、考试快照与交卷、学习权限、内容安全和文件存储，替代前端当前基于 `localStorage` 的业务状态。

前端文档中的产品规则和接口契约是本设计的业务输入；`AGENTS.md` 与原 UI 实施计划中关于“不发送网络请求”“使用本地 Repository”的内容只是一阶段前端实现约束，不作为后端架构要求。

### 1.1 需求来源与优先级

本设计直接依据以下文件：

1. `E:/frontend/online-education-gpt/frontend/docs/项目说明文档.md`：角色、产品规则、领域字段和接口对齐基准。
2. `E:/frontend/online-education-gpt/frontend/docs/接口接入改造清单.md`：API 路径、前后端职责和联调验收基准。
3. `E:/frontend/online-education-gpt/frontend/AGENTS.md`：已经确认的业务不变量；其中只针对纯前端一期的技术限制不继承。
4. `E:/frontend/online-education-gpt/frontend/需求描述.txt`：原始需求。
5. `E:/frontend/online-education-gpt/frontend/docs/superpowers/plans/2026-11-05-online-education-ui-implementation.md`：前端实现背景，不代表后端任务已经完成。

发生冲突时，以更具体且更新的 `项目说明文档.md`、`接口接入改造清单.md` 和本设计中的明确决策为准；不能静默改变已确认产品行为。实施阶段先把上述字段和错误语义转写成 OpenAPI 契约测试。

## 2. 目标、非目标与失败标准

### 2.1 目标

- 完整支持游客、普通用户、管理员三类身份以及现有前端规定的访问边界。
- 覆盖认证、课程、学习、收藏、优惠券、订单、模拟支付、拼团、秒杀、考试、社区和用户中心。
- 以数据库事务、唯一约束、行锁和幂等键保证并发安全。
- 为前端提供稳定、可校验的 JSON API 和 OpenAPI 文档。
- 支持开发、测试和单机/小规模生产部署，并为后续横向扩容保留边界。
- 所有课程图片与媒体文件保存在本地文件系统，路径符合 `uploadFiles/YYYY/MM/DD/<uuid>.<ext>`。

### 2.2 非目标

- 不接入真实支付、短信、邮件、直播、私信、关注、举报或多语言。
- 不在首期拆分微服务，不引入分布式事务。
- 不使用 MongoDB 或 Redis 作为核心业务事实来源。
- 不建设复杂推荐、搜索引擎、数据仓库或收入分析。
- 不把 Django Admin 作为现有 Vue 管理端的替代品。

### 2.3 失败标准

出现以下任一情况即视为设计落地失败：客户端能够修改成交价格；重复请求产生重复订单、领取记录、活动参与或考试记录；秒杀超卖；拼团失败后订单与优惠券状态不一致；未购用户可读取受保护章节；题库修改影响已发布考试；文件路径可被遍历或越权访问。

## 3. 方案比较与结论

### 3.1 NestJS + Prisma（选择方案）

模块、依赖注入、Guard、Pipe、Interceptor 和 OpenAPI 约定完整，Prisma 提供类型安全的数据访问与迁移，适合现有 Vue + TypeScript 前端。复杂行锁、排斥约束和 `SKIP LOCKED` 通过受控原生 SQL 补充。

### 3.2 NestJS + TypeORM

事务、QueryBuilder 和悲观锁表达直接，也能保持 NestJS 的工程结构；但实体与 DTO 隔离、迁移一致性和类型体验需要更多纪律，未优先于 Prisma。

### 3.3 原生 Fastify + Prisma/Kysely

运行时轻量、性能良好，但权限、模块、事务入口、错误映射、OpenAPI 和后台任务规范都需项目自行搭建。当前项目跨领域状态较多，节省的框架开销不足以抵消维护成本。

### 3.4 决策

采用 **NestJS + Prisma 模块化单体**。所有领域运行于一个部署单元和一个 PostgreSQL 数据库中，但 Nest Module、事务入口和依赖方向按领域隔离。达到明确的容量或组织边界后，再通过 Outbox 事件逐步拆分，而不是预先微服务化。

## 4. 技术栈

| 类别 | 选择 | 用途 |
| --- | --- | --- |
| 运行时 | Node.js 26 LTS | 生产 LTS 运行时 |
| 语言 | TypeScript 严格模式 | 与前端共享语言和类型习惯 |
| Web | NestJS + Fastify Adapter | HTTP API、依赖注入、模块与生命周期 |
| 数据校验 | Nest DTO + ValidationPipe | 请求边界校验和 OpenAPI 元数据 |
| ORM | Prisma ORM | 类型安全数据访问、事务与 Repository 实现 |
| 驱动 | Prisma PostgreSQL Adapter/Driver | PostgreSQL 连接与连接池 |
| 迁移 | Prisma Migrate + SQL migration | 模型迁移及高级数据库约束 |
| 数据库 | PostgreSQL | 业务事实、约束、事务 |
| 缓存与协调 | Redis | 限流、短缓存、BullMQ 数据和可选分布式锁 |
| 后台任务 | BullMQ + Job Scheduler | 到期拼团、考试超时交卷、清理任务 |
| 密码与令牌 | argon2 + `@nestjs/jwt` | 密码散列、短期访问令牌 |
| 文件 | 本地文件系统 | 图片、音视频和图文附件 |
| 测试 | Jest、Supertest、Testcontainers | 单元、集成和 API 测试 |
| 质量 | ESLint、Prettier、`tsc --noEmit` | 格式、静态检查和提交门禁 |
| 可观测性 | Pino、OpenTelemetry、Prometheus、Sentry | 日志、指标、链路和异常 |
| 包管理 | npm + `package-lock.json` | 与前端一致的依赖锁定方式 |

具体依赖补丁版本由实施时锁定；生产升级必须经过测试环境和迁移演练。

NestJS 使用 Fastify Adapter 与 `@fastify/multipart`，不引入只支持 Express/Multer 的上传中间件。配置通过 `@nestjs/config` 在启动时按环境 Schema 校验；缺失密钥、数据库地址或上传根目录时应拒绝启动。

## 5. 总体架构

```text
Vue 3 前端
    │ HTTPS / JSON / multipart
    ▼
Nginx（TLS、限流、上传大小、受保护文件内部转发）
    │
    ▼
NestJS 模块化单体
    ├─ Interface 层：Controller、DTO、Guard、Pipe、异常过滤器
    ├─ Application 层：用例、事务入口、权限编排
    ├─ Domain 层：实体、值对象、状态机、领域规则
    └─ Infrastructure 层：Prisma Repository、Redis、文件系统、BullMQ
          ├─ PostgreSQL
          ├─ Redis
          └─ uploadFiles/

BullMQ Worker / Scheduler ──复用 Application 与 Infrastructure 层
```

### 5.1 依赖规则

- Controller 不得直接调用 Prisma Client 或操作数据库模型。
- Application 层控制事务和跨 Repository 用例。
- Domain 层使用纯 TypeScript，不得依赖 NestJS、Prisma、Redis 或 BullMQ。
- Infrastructure 层实现 Domain/Application 定义的端口。
- 读取接口可使用专用查询 Repository，避免为纯查询强行装载完整聚合。
- 跨领域写入必须从明确的应用服务入口发生，不允许在 ORM 事件钩子里隐藏业务状态变化。
- 普通事务使用 Prisma interactive transaction；`FOR UPDATE`、advisory lock、exclusion constraint、`SKIP LOCKED` 和条件扣库存使用集中封装、参数化的原生 SQL，禁止在 Controller 中散落 SQL。
- FFmpeg/ffprobe、图片解码和其他 CPU/子进程工作放入 BullMQ Worker；API 进程只做流式落盘与轻量校验，避免阻塞 Node.js event loop。

## 6. 推荐目录

```text
backend/
├─ package.json
├─ package-lock.json
├─ nest-cli.json
├─ tsconfig.json
├─ tsconfig.build.json
├─ .env.example
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts
├─ src/
│  ├─ main.ts
│  ├─ worker.ts
│  ├─ app.module.ts
│  ├─ common/
│  │  ├─ decorators/
│  │  ├─ dto/
│  │  ├─ filters/
│  │  ├─ guards/
│  │  ├─ interceptors/
│  │  └─ pipes/
│  ├─ core/
│  │  ├─ config/
│  │  ├─ database/
│  │  ├─ redis/
│  │  ├─ security/
│  │  ├─ idempotency/
│  │  ├─ logging/
│  │  └─ time/
│  ├─ modules/
│  │  ├─ auth/
│  │  ├─ courses/
│  │  ├─ learning/
│  │  ├─ coupons/
│  │  ├─ orders/
│  │  ├─ promotions/
│  │  ├─ exams/
│  │  ├─ community/
│  │  ├─ uploads/
│  │  └─ users/
│  │     └─（模块按需含 controller、dto、application、domain、infrastructure）
│  └─ queues/
│     ├─ queues.module.ts
│     ├─ group-settlement.processor.ts
│     ├─ exam-submission.processor.ts
│     └─ cleanup.processor.ts
├─ uploadFiles/
├─ tests/
│  ├─ unit/
│  ├─ integration/
│  ├─ api/
│  └─ concurrency/
└─ docs/
```

每个业务模块导出一个 Nest Module。模块内的小型领域可以合并文件；不得为了目录形式制造只有一两个函数的空层。`PrismaService` 只在数据库基础设施模块中创建，业务模块通过 Repository/Query Service 使用，避免 Prisma Client 渗透到 Controller。

## 7. 领域模块与职责

| 模块 | 核心职责 |
| --- | --- |
| auth/users | 注册登录、会话、角色、资料、密码、登录限流 |
| courses | 课程、章节、发布/下架、类型锁定、富文本清洗 |
| uploads | 本地文件校验、落盘、元数据、访问授权、清理 |
| learning | 学习资格、章节访问、进度和收藏 |
| coupons | 模板、启停批次、领取、核销、退款恢复 |
| orders | 服务端报价、订单、模拟支付、学习权益 |
| promotions | 活动互斥、拼团、团组结算、秒杀库存 |
| exams | 题库、组卷、发布快照、答题、自动/手动交卷、判分 |
| community | 帖子、两层评论、屏蔽词、作者删除权限 |
| users/query | 用户中心概览和当前用户各类分页查询 |

## 8. 数据模型

所有主键使用 UUID；金额使用 `BIGINT` 整数分；时间使用 `TIMESTAMPTZ` 并以 UTC 存储；前端按 `Asia/Shanghai` 展示。重要表均有 `created_at`、`updated_at`，可编辑资源增加整数 `version`。

Prisma Schema 负责模型、关系和普通索引；PostgreSQL 的部分唯一索引、GiST/exclusion constraint、检查约束和必要触发器写入 Prisma migration 中的受版本控制 SQL。禁止在生产启动时使用 `db push`，所有环境只执行已审阅的 `prisma migrate deploy`。

### 8.1 身份

- `users`：email 唯一、password_hash、nickname、avatar_file_id、gender、role、status。
- `auth_sessions`：user_id、refresh_token_hash、expires_at、revoked_at、last_seen_at、客户端摘要。
- 登录失败限流放 Redis；账户与会话事实仍在 PostgreSQL。

### 8.2 课程与文件

- `courses`：title、type、cover_file_id、summary、description_html、instructor、original_price、sale_price、status、type_locked、version。
- `chapters`：course_id、title、order_no、type、media_file_id、content_html；`(course_id, order_no)` 唯一。
- `upload_files`：owner_id、category、relative_path、original_name、extension、mime_type、size_bytes、sha256、width、height、visibility、status。
- 首次成功保存章节时，在同一事务中把 `courses.type_locked=true`；章节类型必须等于课程类型。
- 课程发布、下架、字段可编辑矩阵由领域状态机验证。

课程编辑矩阵固定为：

| 操作 | 草稿 | 已发布 | 已下架 |
| --- | --- | --- | --- |
| 名称、类型、原价、售价 | 可编辑；有首章后类型锁定 | 不可编辑 | 不可编辑 |
| 讲师、封面、简介、详细介绍 | 可编辑 | 不可编辑 | 可编辑 |
| 章节增删改和排序 | 可编辑 | 不可编辑 | 可编辑 |
| 发布 | 可执行 | 不适用 | 可重新发布 |
| 下架 | 不适用 | 可执行 | 不适用 |

章节标题不超过 60 字符、课程标题不超过 40 字符；章节顺序始终从 1 连续编号。已产生订单、权益或学习记录的课程不做物理删除；管理员删除章节时采用归档。课程权益面向课程整体，用户可访问该课程当前所有未归档章节，包括购买后新增章节；不保存购买时章节快照。归档章节不再对学员开放，必要的合规下线可立即生效。课程新增有效章节后，原已完成记录重新按当前章节集合计算，未访问新章节前展示为未完成。

### 8.3 学习与收藏

- `course_entitlements`：user_id、course_id、source、source_order_id、granted_at、revoked_at；有效权益 `(user_id, course_id)` 唯一。
- `learning_records`：user_id、course_id、last_chapter_id、last_visited_at、completed_at。
- `learning_visits`：record_id、chapter_id、first_visited_at；`(record_id, chapter_id)` 唯一。
- `course_favorites`：user_id、course_id、created_at；`(user_id, course_id)` 唯一。

### 8.4 优惠券

- `coupon_templates`：name、amount、start_at、end_at、total_quantity、per_user_limit、enabled、activation_version、version。
- `coupon_template_courses`：template_id、course_id；组合唯一。
- `user_coupons`：template_id、user_id、activation_version、status、claimed_at、used_at、order_id；`(template_id, user_id, activation_version)` 唯一。
- 停用模板时，同一事务批量把 `unused/restored` 改为 `invalidated`；重新启用递增 `activation_version`。
- 每笔订单最多使用一张券；优惠券同时适用于普通售价、拼团价和秒杀价，实付为 `max(0, current_price - coupon_amount)`，不允许叠加。
- 发放总量只统计当前启用批次中未失效的领取记录；历史 `invalidated` 不占重新启用后的发放量。
- 创建订单时原子核销用户券并写入 `order_id`；订单因待支付超时或业务取消而未成交时恢复为 `restored`。拼团失败退款必须恢复该订单所用券；普通已支付订单和秒杀已支付订单首期不提供主动退款，因此不发生退券。

### 8.5 报价、订单与幂等

- `order_quotes`：user_id、course_id、purchase_kind、promotion_id、group_id（仅加入指定团时使用）、coupon_id、四个金额字段、expires_at、consumed_at。
- `orders`：order_no 唯一、user_id、course_id、purchase_kind、promotion_id、group_id、coupon_id、金额快照、status、paid_at、refunded_at。
- `order_events`：order_id、from_status、to_status、reason、operator_id、created_at，用于审计。
- `idempotency_records`：scope、user_id、key、request_hash、status_code、response_body、expires_at；`(scope, user_id, key)` 唯一。
- 成交金额永远来自服务端报价，创建订单只接受 `quote_id`，不接受客户端价格。
- 报价默认有效 10 分钟；待支付订单默认 15 分钟失效。两个时长均为配置项，但改变默认值需同步前端倒计时。
- 首期模拟支付只有“成功”结果，不模拟渠道失败；同一待支付订单可以安全重试支付接口。
- 普通用户首期不能主动取消已支付订单，也没有普通购买/秒杀退款流程。待支付超时由任务置为 `cancelled` 并恢复优惠券；拼团失败是唯一自动退款路径。
- 课程售价必须为正整数分；首期的 0 元订单仅由优惠券抵扣产生，仍走完整订单与确认报名流程，不设置“免费课程自动获得”分支。
- 普通购买实付大于 0 时使用“创建订单 → 模拟支付”两步；实付为 0 时，创建订单接口在同一事务直接把订单置为 `paid`、核销券并授予权益，响应明确返回已完成订单，前端不再调用支付接口。
- 拼团和秒杀不产生可长时间停留的 `pending-payment` 订单：专用参与/购买接口消费有效 quote，并在一个数据库事务内完成建单、模拟支付和活动副作用。资格或库存冲突时不创建订单、不核销券，返回 409，用户需重新报价。

### 8.6 拼团与秒杀

- `promotions`：course_id、type、price、start_at、end_at、state、version、cancelled_at。
- `group_buy_rules`：promotion_id、target_size。
- `seckill_rules`：promotion_id、total_stock、remaining_stock。
- `groups`：promotion_id、creator_id、status、member_count、expires_at、succeeded_at、failed_at。
- `group_members`：group_id、user_id、order_id、paid_at；`(promotion_id, user_id)` 通过冗余 promotion_id 或辅助参与表建立唯一约束。
- 同一课程的拼团与秒杀时间区间使用 PostgreSQL exclusion constraint 或事务内加课程级 advisory lock 后校验，避免并发创建重叠活动。
- 重叠限制覆盖同课程的所有活动组合，包括两个拼团、两个秒杀或拼团与秒杀；任意时间交集均拒绝。
- 仅未开始活动可编辑或取消；进行中禁止修改类型、价格、时间、目标人数和库存；已结束只读。
- 用户可以发起新团，也可以加入现有待成团团组。团组在发起者模拟支付成功时创建，发起者立即计为第一个已支付成员；加入者支付成功后才计数。
- 加入团的 quote 必须记录目标 `groupId`，加入接口路径中的 `groupId` 必须与 quote 一致。团位不在报价或建单前预留；原子参与事务锁定目标团并再次验证容量。团已满、已成功或已失效时整个请求失败，优惠券保持可用，前端可选择其他团或发起新团。
- 团组截止时间等于活动结束时间。成员款项在模拟语义上已支付，但订单保持 `pending-group`，成团后转为 `paid` 并授予权益，失败后转为 `refunded`。
- 活动进行中，用户端报价必须显式选择 `purchaseKind`。首期允许用户仍按普通售价购买，但一个订单只能选择普通、拼团或秒杀之一；前端负责入口展示，后端按选择重新校验价格和资格。

### 8.7 题库与考试

- `questions`、`question_options`：题型、题干、选项、正确项、解析、固定分值、启用状态。
- `exams`：标题、说明、时长、及格分、总分、状态、published_at、version。
- `exam_question_snapshots`：exam_id、source_question_id、order_no、题干/选项/答案/解析/分值完整快照。
- `exam_attempts`：exam_id、user_id、started_at、deadline_at、submitted_at、submit_source、score、passed、status；`(exam_id, user_id)` 唯一。
- `exam_answers`：attempt_id、question_snapshot_id、selected_option_ids、score。
- 题型仅有单选和多选，选项 2～6 个；单选恰好一个正确项，多选至少两个正确项。
- 单选答对得固定分值；多选必须与正确集合完全一致且无错选才得分，不给部分分。
- 总分等于快照题目分值之和；及格分大于 0 且不超过总分。
- 考试没有额外的开放/关闭时间窗；只有草稿和已发布状态。发布时生成不可变快照，已有作答后不能撤回为草稿或改变题目快照。
- 只有普通登录用户可开始已发布考试，每人每场一次。前端每次修改答案后通过防抖调用答案保存接口；服务端按 `(attempt_id, question_snapshot_id)` 幂等覆盖当前选择，并拒绝截止后修改。
- 正式提交在锁定 attempt 后读取服务端已保存答案判分；提交请求可以附带最后一批答案，并在同一事务先合并再判分。
- 到达 `deadline_at` 后由手动请求或后台任务完成唯一一次提交。后台任务使用服务器已保存答案，未保存题目按未作答计 0 分。提交后立即返回得分、通过状态、用户答案、正确答案和解析。

### 8.8 社区

- `posts`：author_id、content、image_file_id、created_at、deleted_at。
- `post_comments`：post_id、author_id、content、created_at、deleted_at。
- `comment_replies`：comment_id、author_id、target_user_id、content、created_at、deleted_at。
- `blocked_words`：word、normalized_word 唯一、enabled、version。
- 首期不保留社区内容审计副本。删除一级评论使用数据库事务物理删除，并通过外键 `ON DELETE CASCADE` 删除全部回复；删除单条回复只删除该回复。帖子删除同样物理删除其评论与回复，关联图片在无其他引用后进入文件清理流程。

## 9. 文件上传与本地存储

### 9.1 路径规则

- 配置 `UPLOAD_ROOT`，默认指向项目运行目录下的 `uploadFiles`。
- 文件相对路径严格为 `YYYY/MM/DD/<uuid>.<ext>`；完整路径为 `UPLOAD_ROOT / relative_path`。
- 日期目录按 `Asia/Shanghai` 的上传日期生成，避免运维查看时跨日困惑。
- UUID 使用服务端生成的随机 UUID，客户端文件名只作为展示元数据，不能参与物理路径。
- 数据库保存相对路径，例如 `2026/11/19/550e8400-e29b-41d4-a716-446655440000.webp`，不保存机器绝对路径。

### 9.2 上传流程

1. API 根据用途检查角色和权限。
2. 使用 Node.js Stream 流式写入同目录临时文件，边读取边计算 SHA-256，并强制大小上限，禁止把整个媒体文件读入内存。
3. 根据文件魔数与实际 MIME 判断类型，由服务端映射白名单扩展名；不信任客户端扩展名和 `Content-Type`。
4. 图片使用 `sharp` 解码验证并读取宽高；媒体文件至少执行容器/MIME 校验，并由 BullMQ 任务调用 `ffprobe` 获取时长与编码信息。
5. 通过校验后使用 `fs.rename` 在同一文件系统内原子移动到正式 UUID 路径，并写入 `upload_files`。
6. 数据库写入失败时删除正式文件；删除失败进入清理任务。临时文件由周期任务清理。

图片在同步解码校验成功后直接进入 `active`；音视频落盘后返回 `pending` 文件记录，并投递媒体检测任务。草稿章节可以暂时关联 `pending` 文件，但课程发布和课程重新发布必须确保所有引用媒体均为 `active`。Worker 检测成功后写入时长、编码等元数据并置为 `active`；失败置为 `rejected`、记录可展示的失败原因并安排物理文件清理。管理端通过 `GET /api/admin/uploads/{id}` 查询状态，首期不要求 WebSocket 推送。

### 9.3 类型与容量

- 课程封面、头像、社区图片：PNG、JPEG、WebP，单文件默认不超过 2 MiB。
- 视频、音频的格式与大小通过配置白名单管理；首版建议 MP4、WebM、MP3、M4A，具体上限由部署容量确认后配置。
- 富文本只能引用本系统已登记且允许当前业务使用的文件 URL；保存时服务端再次执行 HTML 白名单清洗。

### 9.4 访问策略

- 不把整个 `uploadFiles` 目录作为无鉴权静态目录暴露。
- 公开封面和公开社区图片可走 `/api/files/{file_id}`，验证 `visibility=public` 后返回。
- 章节音视频、图文附件通过章节内容接口验证学习权益后返回短期签名 URL，或由 Nginx `X-Accel-Redirect` 从内部目录发送。
- 本地开发可以由 NestJS/Fastify 的流式响应提供文件；生产环境由 Nginx 处理 Range 请求和大文件传输，NestJS 只做授权并返回 `X-Accel-Redirect`。
- 所有路径在访问前通过 `resolve` 后校验仍位于 `UPLOAD_ROOT` 内，拒绝 `..`、绝对路径、符号链接逃逸和未知记录。

### 9.5 部署影响

- 单实例部署可使用宿主机持久卷；容器部署必须把 `uploadFiles` 挂载到持久卷。
- 多 API 实例时必须共享同一个文件卷，或保持上传与读取的会话粘性；后者不适合作为长期方案。
- 数据库备份与文件目录备份必须形成同一恢复点。每日增量、定期全量，并执行恢复演练。
- 文件表采用 `pending/active/rejected/orphaned/deleted` 状态，避免业务记录与磁盘文件长期失配。

## 10. API 约定

### 10.1 通用协议

- 保持前端既有 `/api/...` 路径，避免无必要改造；未来破坏性版本使用 `/api/v2`。
- JSON 和 TypeScript DTO 使用 camelCase；Prisma 字段也使用 camelCase，并通过 `@map`/`@@map` 映射 PostgreSQL 的 snake_case 表名与列名。
- 列表统一返回 `{ items, page, pageSize, total }`。
- 时间返回 ISO 8601 UTC；活动、考试和倒计时相关响应附 `serverTime`。
- 可编辑资源返回 `version`；更新要求 `If-Match`，冲突返回 409。
- 写操作按契约要求携带 `Idempotency-Key`。
- 请求统一透传/生成 `X-Request-ID`。
- 全局 `ValidationPipe` 启用转换、白名单和拒绝未知字段；响应 DTO 不直接序列化 Prisma 查询结果，以防内部列意外进入接口。
- `@nestjs/swagger` 生成 OpenAPI；CI 导出并检查 Schema 变更，前端可据此生成类型，但人工维护的业务错误码仍是契约的一部分。

### 10.2 错误格式

```json
{
  "code": "ALREADY_BOUGHT_COURSE",
  "message": "你已购买该课程",
  "fieldErrors": { "salePrice": "售价不能高于原价" },
  "requestId": "..."
}
```

- 400：格式或语义错误；401：未认证；403：无权限；404：资源不存在。
- 409：状态、版本、唯一性或库存冲突；422：字段校验或屏蔽词命中；429：限流。
- 屏蔽词错误额外返回 `hitWords`。
- 不向客户端返回堆栈、SQL、文件绝对路径或账号存在性等敏感细节。

### 10.3 主要接口

接口路径遵循前端《接口接入改造清单》，包括：

- `/api/auth/*`、`/api/me`：认证、资料、密码和用户中心。
- `/api/courses/*`、`/api/admin/courses/*`：课程与章节。
- `/api/admin/uploads/images`，并补充受保护媒体上传与文件读取接口。
- `/api/me/favorites`、`/api/me/learning`：收藏与学习记录。
- `/api/admin/coupon-templates`、`/api/me/coupons`：优惠券。
- `/api/orders/quotes`、`/api/orders`、`/api/payments/{id}/simulate`：交易。
- `/api/group-buys`、`/api/groups`、`/api/seckills`：活动。
- `/api/admin/questions`、`/api/admin/exams`、`/api/exams`、`/api/attempts`：考试；作答期间使用 `PUT /api/attempts/{id}/answers/{questionSnapshotId}` 幂等保存答案。
- `/api/community`、`/api/admin/blocked-words`：社区。

OpenAPI 是接口的机器可读基准，但关键错误码、状态机和幂等语义还必须写入人工维护的接口说明。

媒体接口至少包括 `POST /api/admin/uploads/media` 和 `GET /api/admin/uploads/{id}`；上传响应返回 `{ id, status, originalName, sizeBytes }`，状态为 `pending/active/rejected`。

## 11. 身份、权限与安全

- 密码使用 Argon2id 散列，绝不存储或记录明文。
- Access Token 有效期建议 15 分钟，通过响应返回并由前端保存在内存；Refresh Token 仅通过 `Secure`、`HttpOnly`、合适 `SameSite` 的 cookie 传输，其哈希保存在 `auth_sessions`。
- 注册输入为邮箱、密码、昵称；确认密码只用于前端和请求校验，不单独存储。密码固定 8 位，只能由英文字母和数字组成，且至少包含一个字母和一个数字。
- 注册账号固定为普通用户，注册成功后不自动登录；邮箱全局唯一。登录失败统一返回“邮箱或密码错误”。
- Refresh Token 每次使用都轮换；检测到已使用 token 再次出现时撤销该 token family。允许同一用户多设备会话；修改密码撤销全部会话，退出登录撤销当前会话。
- Refresh Cookie 使用 `Secure`、`HttpOnly`、`SameSite=Lax`，Path 限制为认证刷新路径；刷新与退出接口同时校验允许的 `Origin/Referer`。若前后端必须跨站部署，则改为 `SameSite=None` 并增加双提交 CSRF token，不能只放宽 cookie。
- 修改密码、退出登录和管理员禁用账号时撤销相关 Refresh Session。
- API 在每个资源入口同时执行角色权限和对象权限，前端路由守卫只改善体验。
- 管理端写操作、登录、注册、上传和高风险交易分别限流。
- CORS 只允许配置中的前端源；生产强制 HTTPS、安全响应头和可信代理配置。
- 富文本使用服务端 HTML 白名单；屏蔽词校验覆盖帖子、评论和回复。
- 日志对 token、密码、cookie、富文本正文和个人信息脱敏。

## 12. 事务、幂等与并发

### 12.1 幂等通用规则

- 下单、支付、领券、参团、秒杀购买、交卷均要求 `Idempotency-Key`。
- 首次请求保存“作用域 + 用户 + key + 请求摘要”；同 key 同摘要返回原响应，同 key 不同摘要返回 409。
- 幂等记录不是业务唯一约束的替代品；数据库仍必须存在相应唯一索引。

### 12.2 报价与购买

1. 创建报价时服务端读取课程、活动和优惠券，计算金额并保存短期报价。
2. 普通购买创建订单时锁定报价和用户券，检查报价未过期、未消费、课程可购且用户无权益；事务内创建订单、消费报价并核销优惠券。
3. 普通购买实付大于 0 时由模拟支付接口推进订单并授予权益；实付为 0 时在创建订单事务内直接完成支付状态和权益。
4. 拼团发起、拼团加入和秒杀购买由各自专用接口消费报价，在单个 Prisma interactive transaction 中完成建单、模拟支付、核销券及活动副作用，不向客户端暴露中间 `pending-payment` 状态。
5. 需要行锁的语句通过事务客户端执行参数化原生 SQL；同一用例中的后续 Prisma 操作必须继续使用该 transaction client，禁止意外回到全局 Prisma Client。

### 12.3 秒杀

- 锁定活动规则行，或使用条件更新 `remaining_stock = remaining_stock - 1 WHERE remaining_stock > 0`。
- 同一事务创建唯一参与记录/订单并扣库存；任何一步失败全部回滚。
- `(promotion_id, user_id)` 和有效 `(user_id, course_id)` 约束防止重复购买。
- Redis 可做入口削峰，但不能成为最终库存真相。

### 12.4 拼团

- 支付成功后才插入 `group_members` 并增加人数。
- 加入时 `SELECT ... FOR UPDATE` 锁定团组；达到目标人数后同一事务把团组设为成功、成员订单设为已支付并批量授予权益。
- BullMQ Job Scheduler 周期投递团组结算任务，Worker 使用 `FOR UPDATE SKIP LOCKED` 分批处理；失败团组在同一事务退款并恢复仍符合模板规则的优惠券。
- 任务可重复执行，终态检查保证幂等。

### 12.5 考试

- `(exam_id, user_id)` 唯一保证每场考试一次正式作答。
- 手动与超时交卷都锁定 attempt；只有 `in_progress` 可进入 `submitted`，后到请求读取既有结果。
- 答案、得分与 attempt 状态在同一事务写入。

## 13. 状态机

- 课程：`draft → published → downlisted → published`；不允许从任意状态直接删除历史关联数据。
- 活动展示状态由时间、取消状态和课程发布状态共同计算；存储时间不因课程下架而改变。
- 订单：`pending-payment → paid`；拼团为 `pending-payment → pending-group → paid/refunded`；取消只在允许阶段发生。
- 优惠券：`unused/restored → used`，失败退款可 `used → restored`，模板停用可 `unused/restored → invalidated`；过期是服务端按时间返回的终止可用状态。
- 团组：`forming → succeeded/failed`。
- 考试作答：`in_progress → submitted/auto-submitted`，两个终态在业务上都属于已正式提交。

所有迁移函数必须显式校验来源状态，非法迁移返回 409，并写入审计事件。

## 14. 后台任务

- BullMQ Job Scheduler 每分钟投递扫描到期未成团团组的任务，执行退款、退券。
- BullMQ Job Scheduler 每分钟投递考试超时扫描任务并自动交卷。
- 定期投递清理过期报价、幂等响应、上传临时文件与无业务引用 orphan 文件的任务。
- 可选生成低频聚合统计，但用户中心概览首期可直接查询数据库。
- 任务仅接收资源 ID 或扫描游标，执行时重新读取最新状态；自动重试必须设置退避、上限和失败告警。
- 重复任务和资源任务使用稳定 `jobId` 去重，但数据库终态与唯一约束仍是最终幂等保证；Redis/BullMQ 数据丢失后，周期扫描必须能够从 PostgreSQL 重建待处理工作。

## 15. 缓存策略

- 首页推荐、公开课程摘要和活动列表可短缓存 30～60 秒。
- 用户权益、库存、优惠券可用性和考试状态不使用长缓存作为判定依据。
- 写操作成功后按标签主动失效相关公开缓存；缓存失效失败不能影响主事务提交。
- 防止缓存击穿可使用短锁，但优先保持实现简单和可观测。

## 16. 测试与验收

### 16.1 测试层级

- Domain 单元测试：状态机、金额、题目校验、判分、屏蔽词匹配。
- Application 测试：使用 Testcontainers 启动真实 PostgreSQL，测试 Prisma 事务、唯一约束、原生行锁和回滚。
- API 测试：认证、权限、错误码、分页、DTO 裁剪、上传和 Range 授权。
- 并发测试：重复下单、领券、参团、秒杀库存和双重交卷。
- BullMQ 测试：重复投递、Worker 崩溃恢复、到期边界和数据库 `SKIP LOCKED`。
- 契约测试：从 OpenAPI 校验前端期望字段、枚举、金额单位和时间格式。

### 16.2 必测不变量

- 课程首章后类型永久锁定；已购用户可学习已下架课程。
- 客户端无法指定或修改成交金额。
- 并发库存不为负，同一用户不会重复获得同一课程权益。
- 拼团失败的订单退款和优惠券恢复不可分割。
- 拼团加入和秒杀购买在库存/团位冲突时不留下订单或已核销优惠券。
- 发布考试保存完整快照，多选必须完全匹配；浏览器关闭后由 Worker 超时提交时使用服务端已保存答案。
- 删除一级评论不留下回复；用户只能删除自己的内容。
- 游客无法读取章节正文和受保护媒体。
- 上传文件最终路径符合约定，伪造扩展名、超限、路径遍历和越权读取均被拒绝；`pending/rejected` 媒体不能随课程发布。

### 16.3 演示种子策略

- 后端作为全新系统上线，不迁移任何浏览器 `localStorage` 数据，也不承诺复用前端 Mock 记录 ID。
- 提供显式 CLI 命令初始化演示数据，例如 `npm run seed:demo`；命令只能在空库或明确的测试/演示环境运行。
- 种子包含管理员、普通用户、已发布/草稿/下架课程、章节、优惠券、进行中与已结束活动、团组、题目、考试、社区内容和屏蔽词，覆盖前端主要展示状态。
- 演示账号保持前端文档约定：`admin@example.com` 与 `user@example.com`；初始密码只在开发/演示配置中提供，并通过正常 Argon2id 流程写入散列。
- 种子使用稳定业务键或固定 UUID，使自动化测试可重复；密码散列可以每次使用随机盐，不依赖散列值相同。
- 初始化命令在事务内执行，失败全部回滚；重复执行默认拒绝，测试专用的 `--reset` 必须同时满足非生产环境和显式确认。
- 生产 API 不注册 seed/reset 路由。测试环境如确需 HTTP 重置，使用独立构建开关、管理员之外的测试凭据和网络访问控制。

## 17. 部署与运行

### 17.1 开发

- Docker Compose 启动 PostgreSQL、Redis；NestJS API 和 BullMQ Worker 可直接在 Windows、WSL 2 或容器中运行。
- 本地 `uploadFiles` 加入 `.gitignore`，测试使用独立临时 `UPLOAD_ROOT`。
- 使用演示 seed CLI 初始化全新数据库；不实现前端 `localStorage` 数据迁移。测试 reset 能力不得暴露到生产路由。

### 17.2 生产起步拓扑

- Nginx 1 个入口。
- NestJS API 1～2 个进程/容器，按 CPU 和数据库连接池压测结果调整；不依赖进程内共享状态。
- BullMQ Worker 独立进程；重复任务使用 BullMQ Job Scheduler，调度注册需使用稳定 job key 保证幂等，不要求单实例 Beat。
- PostgreSQL、Redis 使用独立持久化服务。
- `uploadFiles` 使用持久卷并纳入备份。

### 17.3 健康检查

- `/health/live` 只检查进程存活。
- `/health/ready` 检查数据库和关键配置；Redis 故障是否阻止就绪按功能降级策略决定。
- 指标至少包含请求延迟/错误率、数据库连接池、任务积压与失败、结算延迟、上传失败、磁盘容量和剩余 inode。

## 18. 分阶段交付

1. 工程基础：配置、数据库、迁移、错误格式、日志、测试容器和 CI。
2. 认证与账号：登录、注册、会话、角色和资料。
3. 课程与上传：课程/章节、发布状态、富文本、本地图片与媒体文件。
4. 公开读取：课程、首页、活动列表、字段裁剪和服务端时间。
5. 交易基础：优惠券、报价、订单、模拟支付、权益和收藏/学习。
6. 活动闭环：拼团、秒杀、库存、定时结算和并发测试。
7. 考试：题库、快照、作答、交卷与判分。
8. 社区：帖子、两层评论、屏蔽词和作者权限。
9. 用户中心聚合、缓存、可观测性、备份恢复和端到端联调。

每阶段先交付 OpenAPI 与后端测试环境，再切换对应前端 Repository；不要等待所有模块完成后一次性联调。

## 19. 约束与实现者可决定事项

已经确定且不得自行改变：Node.js 26 LTS、TypeScript 严格模式、NestJS + Prisma 模块化单体、PostgreSQL 事实源、Redis + BullMQ 后台任务、整数分、UTC 存储、服务端状态判定、本地文件存储路径、模拟支付语义以及前端文档中的业务不变量。

系统按全新后端初始化，不迁移现有浏览器本地数据；演示内容通过确定性种子生成。

实施者可以在不改变行为的前提下决定：模块内文件拆分、具体 Repository 基类、DTO 命名、索引名称、日志供应商、监控面板布局和依赖补丁版本。视频/音频单文件上限、生产磁盘容量与保留周期需要在部署规划中按实际资源填写，但不影响总体架构。

