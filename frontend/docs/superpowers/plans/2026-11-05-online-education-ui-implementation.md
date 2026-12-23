# 知序课堂一期 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建“知序课堂”一期 Vue 3 静态前端，完整演示用户端、管理端以及课程、交易、活动、考试和社区的本地状态闭环。

**Architecture:** 单个 Vue 3 + Vite + TypeScript 应用，以四个 Layout 和路由元信息划分用户端、用户中心、管理端与认证页面。页面经 Store/Service 调用本地 Repository，Repository 使用 Mock 种子和带版本号的 localStorage；以后可用 API Repository 替换而不改页面。

**Tech Stack:** Vue 3、Vite、TypeScript、Vue Router、Pinia、Element Plus、SCSS、Vitest、Vue Test Utils、Playwright、ESLint、Prettier。

**Spec:** `docs/superpowers/specs/2026-11-05-online-education-ui-design.md`

## Global Constraints

- 一期不得发送网络请求；不得引入 MSW 或把远程 API 当作运行依赖。
- 品牌名固定为“知序课堂”，采用深海军蓝、明亮蓝和金色点缀的现代化视觉方向。
- 不实现直播、专栏、电子书、绑定手机号、忘记密码、真实支付和真实文件上传。
- 密码固定 8 位且必须同时包含英文字母和数字；注册后跳转登录页，不自动登录。
- 日期按 `Asia/Shanghai` 展示。
- 用户端支持基本手机和平板布局；管理端桌面优先。
- 所有业务状态必须经过 Service/Repository，不允许页面直接修改 Mock 数组。
- 当前目录不是 Git 仓库；执行前应由用户决定是否初始化 Git。下列 Commit 步骤只有在 Git 已启用时执行。

## Review Focus

- localStorage 中存在旧版本、破损 JSON 或缺失字段时，应用应回退到种子数据而不是白屏；Task 2 覆盖。
- 活动中下架再重新发布课程时，用户端可见性应恢复但活动计时不重置；Task 7 覆盖。
- 两个标签页或快速重复点击造成重复购买、重复参团、重复领券时，Service 应以用户和业务 ID 去重；Task 6、Task 7 覆盖。
- 考试倒计时结束与用户主动交卷同时发生时，只生成一条考试记录；Task 9 覆盖。
- 删除一级评论时，其所有回复必须一起删除且不能留下孤儿回复；Task 10 覆盖。

---

## File Map

```text
src/
├─ app/                  # 应用启动、Pinia、Router、Element Plus 注册
├─ assets/               # 本地封面、头像、媒体演示资源
├─ components/           # 跨页面组件，按 common/course/community/admin 分组
├─ layouts/              # User、UserCenter、Admin、Auth 四类布局
├─ mock/seeds/           # 各领域初始数据
├─ repositories/         # localStorage 实现与未来 Repository 接口
├─ router/               # 路由表、守卫、路由元类型
├─ services/             # 领域规则与用例
├─ stores/               # 身份和页面共享状态
├─ styles/               # token、reset、用户端主题、管理端主题
├─ types/                # 领域模型
├─ utils/                # 时间、校验、ID、金额
└─ views/                # user、user-center、admin、auth 页面
tests/
├─ unit/                 # Vitest 单元与组件测试
└─ e2e/                  # Playwright 关键流程
```

### Task 1: Scaffold, Quality Gates, and Layout Shells

**Files:**
- Create: `package.json`, `package-lock.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`
- Create: `eslint.config.js`, `.prettierrc.json`, `playwright.config.ts`
- Create: `src/main.ts`, `src/App.vue`, `src/app/createApp.ts`
- Create: `src/layouts/UserLayout.vue`, `src/layouts/UserCenterLayout.vue`, `src/layouts/AdminLayout.vue`, `src/layouts/AuthLayout.vue`
- Create: `src/router/index.ts`, `src/router/routes.ts`
- Create: `tests/unit/app/AppShell.spec.ts`, `tests/setup.ts`

**Interfaces:**
- Produces: `createZhixuApp(): App<Element>` and a router containing placeholder routes for all paths in spec section 7.
- Produces: npm scripts `dev`, `build`, `typecheck`, `lint`, `test`, `test:e2e`.

- [ ] **Step 1: Create the Vite Vue TypeScript scaffold and install the declared runtime/test dependencies**

Use `npm` and commit `package-lock.json`. Do not add Axios or any HTTP client.

- [ ] **Step 2: Write the failing shell test**

```ts
it('renders the route inside the selected layout', async () => {
  expect(wrapper.get('[data-layout="user"]')).toBeTruthy()
  expect(wrapper.text()).toContain('知序课堂')
})
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm run test -- tests/unit/app/AppShell.spec.ts`
Expected: FAIL because `createZhixuApp` and layouts do not exist.

- [ ] **Step 4: Implement the app factory, placeholder route table, and four layout shells**

Keep placeholder pages inline only in `routes.ts`; later tasks replace them with real views.

- [ ] **Step 5: Run quality gates**

Run: `npm run test -- tests/unit/app/AppShell.spec.ts && npm run typecheck && npm run lint`
Expected: all commands PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json index.html vite.config.ts tsconfig*.json eslint.config.js .prettierrc.json playwright.config.ts src tests/setup.ts
git commit -m "chore: scaffold zhixu classroom app"
```

### Task 2: Domain Types, Versioned Storage, Seeds, and Time

**Files:**
- Create: `src/types/auth.ts`, `course.ts`, `promotion.ts`, `commerce.ts`, `exam.ts`, `community.ts`
- Create: `src/repositories/storageKeys.ts`, `versionedStorage.ts`, `localDatabase.ts`
- Create: `src/mock/seeds/index.ts` and one seed file per domain
- Create: `src/utils/time.ts`, `src/utils/id.ts`, `src/utils/money.ts`
- Test: `tests/unit/repositories/versionedStorage.spec.ts`, `tests/unit/utils/time.spec.ts`

**Interfaces:**
- Produces: `readVersioned<T>(key: StorageKey, seed: T): T`, `writeVersioned<T>(key: StorageKey, value: T): void`, `resetDemoData(): void`.
- Produces: `getTimedState(startAt: string, endAt: string, now?: Date): 'upcoming' | 'active' | 'ended'`.
- Produces: `formatShanghaiTime(value: string | Date): string` and `money(value: number): number` using integer cents.

- [ ] **Step 1: Define the six domain type modules and storage key union**

Use discriminated unions for `CourseType`, `QuestionType`, `PromotionType`, order status, activity state and community node kind.

- [ ] **Step 2: Write failing storage and time tests**

```ts
it('falls back to seed when stored JSON is corrupt', () => {
  localStorage.setItem('zhixu.courses.v1', '{broken')
  expect(readVersioned('zhixu.courses.v1', seedCourses)).toEqual(seedCourses)
})

it('calculates activity state without changing the stored dates', () => {
  expect(getTimedState(startAt, endAt, activeNow)).toBe('active')
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm run test -- tests/unit/repositories tests/unit/utils/time.spec.ts`
Expected: FAIL with missing modules.

- [ ] **Step 4: Implement versioned storage, seeds, time, ID, and money helpers**

On corrupt or incompatible data, return a cloned seed and rewrite the current version. Never mutate imported seed arrays.

- [ ] **Step 5: Run tests**

Run: `npm run test -- tests/unit/repositories tests/unit/utils/time.spec.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/types src/repositories src/mock src/utils tests/unit/repositories tests/unit/utils
git commit -m "feat: add local domain storage foundation"
```

### Task 3: Authentication, Registration, and Route Guards

**Files:**
- Create: `src/services/authService.ts`, `src/stores/authStore.ts`
- Create: `src/router/guard.ts`, `src/router/meta.d.ts`
- Create: `src/views/auth/LoginView.vue`, `RegisterView.vue`, `ForbiddenView.vue`
- Create: `src/utils/validators.ts`
- Test: `tests/unit/services/authService.spec.ts`, `tests/unit/router/guard.spec.ts`, `tests/unit/views/RegisterView.spec.ts`

**Interfaces:**
- Consumes: `User`, `UserRole`, versioned user/session storage from Task 2.
- Produces: `login(email: string, password: string): Promise<AuthSession>`, `register(input: RegisterInput): Promise<User>`, `logout(): void`.
- Produces: `isValidRegistrationPassword(value: string): boolean` and `installAuthGuard(router: Router, auth: AuthStore): void`.

- [ ] **Step 1: Write failing validator and auth tests**

```ts
expect(isValidRegistrationPassword('abc12345')).toBe(true)
expect(isValidRegistrationPassword('abcdefgh')).toBe(false)
expect(isValidRegistrationPassword('abc1234!')).toBe(false)
await expect(register(validInput)).resolves.toMatchObject({ role: 'user' })
```

- [ ] **Step 2: Write failing guard tests**

Assert visitor redirect to `/login?redirect=/checkout/course-1`, user rejection from `/admin`, and admin login redirect to `/admin` regardless of public redirect.

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm run test -- tests/unit/services/authService.spec.ts tests/unit/router/guard.spec.ts tests/unit/views/RegisterView.spec.ts`
Expected: FAIL with missing auth modules.

- [ ] **Step 4: Implement auth service, store, guards, and auth views**

Registration success must navigate to `/login`; it must not create a session.

- [ ] **Step 5: Run auth tests and typecheck**

Run: `npm run test -- tests/unit/services/authService.spec.ts tests/unit/router/guard.spec.ts tests/unit/views/RegisterView.spec.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/services/authService.ts src/stores/authStore.ts src/router src/views/auth src/utils/validators.ts tests/unit
git commit -m "feat: add role-aware local authentication"
```

### Task 4: Brand Tokens, Public Navigation, and Home Page

**Files:**
- Create: `src/styles/tokens.scss`, `reset.scss`, `user-theme.scss`, `admin-theme.scss`
- Create: `src/components/common/AppLogo.vue`, `PublicHeader.vue`, `PublicFooter.vue`, `CourseCard.vue`
- Create: `src/views/user/HomeView.vue`
- Modify: `src/layouts/UserLayout.vue`, `src/router/routes.ts`
- Test: `tests/unit/components/PublicHeader.spec.ts`, `tests/unit/views/HomeView.spec.ts`

**Interfaces:**
- Consumes: `authStore.session`, published courses and active promotions via service stubs replaced in later tasks.
- Produces: responsive public shell with nav rules and selected “modernized” brand direction.

- [ ] **Step 1: Write failing navigation tests**

```ts
expect(guestHeader.text()).not.toContain('考试')
expect(userHeader.text()).toContain('考试')
expect(home.text()).toContain('把知识，学成自己的能力')
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- tests/unit/components/PublicHeader.spec.ts tests/unit/views/HomeView.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement brand tokens, header/footer, course card, and home composition**

Use CSS variables derived from the approved deep navy/blue/gold direction; do not use Element Plus default cards for public course cards.

- [ ] **Step 4: Add 1440px, tablet, and 360px component layout assertions**

Assert navigation collapses without hiding login/profile and course cards become one column at narrow width.

- [ ] **Step 5: Run tests and lint**

Run: `npm run test -- tests/unit/components tests/unit/views/HomeView.spec.ts && npm run lint`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/styles src/components/common src/views/user/HomeView.vue src/layouts/UserLayout.vue src/router/routes.ts tests/unit
git commit -m "feat: add zhixu public visual shell"
```

### Task 5: Course Catalog, Detail, Admin Course Rules, and Favorites

**Files:**
- Create: `src/services/courseService.ts`, `src/stores/courseStore.ts`
- Create: `src/views/user/CourseListView.vue`, `CourseDetailView.vue`
- Create: `src/views/admin/courses/CourseListAdminView.vue`, `CourseCreateView.vue`, `CourseDetailAdminView.vue`
- Create: `src/components/course/ChapterList.vue`, `CourseEditor.vue`
- Create: `src/services/favoriteService.ts`
- Test: `tests/unit/services/courseService.spec.ts`, `favoriteService.spec.ts`, `tests/unit/views/CourseDetailView.spec.ts`

**Interfaces:**
- Produces: `listPublishedCourses(): Promise<Course[]>`, `getCourse(id: string): Promise<Course | null>`.
- Produces: `createCourse(input: CreateCourseInput): Promise<Course>`, `addChapter(courseId: string, input: ChapterInput): Promise<Course>`.
- Produces: `setCourseStatus(id: string, status: CourseStatus): Promise<Course>` and `toggleCourseFavorite(userId: string, courseId: string): Promise<boolean>`.

- [ ] **Step 1: Write failing course rule tests**

Assert only published courses appear publicly, first saved chapter locks type, mismatched later chapter type rejects, and downlisted purchased course remains retrievable for learning.

- [ ] **Step 2: Write failing detail rendering tests**

```ts
expect(detail.text()).not.toContain('报名人数')
expect(detail.text()).not.toContain('课程类型')
expect(detail.get('[data-chapter-locked="true"]')).toBeTruthy()
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm run test -- tests/unit/services/courseService.spec.ts tests/unit/services/favoriteService.spec.ts tests/unit/views/CourseDetailView.spec.ts`
Expected: FAIL.

- [ ] **Step 4: Implement course/favorite services, public pages, and admin course pages**

All chapter content remains inaccessible to unentitled users; no free-preview flag exists.

- [ ] **Step 5: Run course tests**

Run: `npm run test -- tests/unit/services/courseService.spec.ts tests/unit/services/favoriteService.spec.ts tests/unit/views/CourseDetailView.spec.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/services/courseService.ts src/services/favoriteService.ts src/stores/courseStore.ts src/views/user src/views/admin/courses src/components/course tests/unit
git commit -m "feat: add course catalog and management"
```

### Task 6: Coupons, Checkout, Orders, and Idempotent Purchase

**Files:**
- Create: `src/services/couponService.ts`, `orderService.ts`
- Create: `src/stores/checkoutStore.ts`
- Create: `src/views/user/CheckoutView.vue`, `PaymentSuccessView.vue`
- Create: `src/views/user-center/OrdersView.vue`, `CouponsView.vue`
- Create: `src/views/admin/coupons/CouponListAdminView.vue`, `CouponCreateView.vue`
- Test: `tests/unit/services/couponService.spec.ts`, `orderService.spec.ts`, `tests/unit/views/CheckoutView.spec.ts`

**Interfaces:**
- Produces: `claimCoupon(userId: string, couponId: string): Promise<UserCoupon>` with user/template uniqueness.
- Produces: `listUsableCoupons(userId: string, courseId: string, now?: Date): Promise<UserCoupon[]>`.
- Produces: `quoteOrder(input: QuoteInput): Promise<OrderQuote>` and `createOrder(input: CreateOrderInput): Promise<Order>`.

- [ ] **Step 1: Write failing coupon tests**

Assert only published courses can be selected when creating a coupon, one claim per user/template, one coupon per order, expiry filtering, and final price floor of zero.

- [ ] **Step 2: Write failing order idempotency tests**

```ts
const [a, b] = await Promise.all([createOrder(input), createOrder(input)])
expect(new Set([a.id, b.id]).size).toBe(1)
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm run test -- tests/unit/services/couponService.spec.ts tests/unit/services/orderService.spec.ts tests/unit/views/CheckoutView.spec.ts`
Expected: FAIL.

- [ ] **Step 4: Implement coupon/order services and views**

Zero-price checkout uses “确认报名” but still creates an order. Ordinary successful purchase grants course entitlement immediately.

- [ ] **Step 5: Run tests**

Run: `npm run test -- tests/unit/services/couponService.spec.ts tests/unit/services/orderService.spec.ts tests/unit/views/CheckoutView.spec.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/services/couponService.ts src/services/orderService.ts src/stores/checkoutStore.ts src/views/user/CheckoutView.vue src/views/user/PaymentSuccessView.vue src/views/user-center src/views/admin/coupons tests/unit
git commit -m "feat: add coupon and local checkout flow"
```

### Task 7: Group Buy and Seckill State Machines

**Files:**
- Create: `src/services/promotionService.ts`, `groupBuyService.ts`, `seckillService.ts`
- Create: `src/views/user/GroupBuyListView.vue`, `GroupBuyDetailView.vue`, `SeckillListView.vue`, `SeckillDetailView.vue`
- Create: `src/views/admin/promotions/GroupBuyAdminView.vue`, `SeckillAdminView.vue`
- Create: `src/components/course/CountdownText.vue`, `GroupRoster.vue`
- Test: `tests/unit/services/promotionService.spec.ts`, `groupBuyService.spec.ts`, `seckillService.spec.ts`

**Interfaces:**
- Produces: `createPromotion(input: CreatePromotionInput): Promise<Promotion>` restricted to published courses and non-overlapping activities.
- Produces: `joinGroup(input: JoinGroupInput): Promise<Group>` and `startGroup(input: StartGroupInput): Promise<Group>`.
- Produces: `purchaseSeckill(input: SeckillPurchaseInput): Promise<Order>` with per-user uniqueness and stock decrement.
- Produces: `listVisiblePromotions(now?: Date): Promise<Promotion[]>` excluding downlisted courses.

- [ ] **Step 1: Write failing lifecycle and course-status tests**

Assert upcoming edit/cancel, active lock, ended re-entry, mutual exclusion, active course downlisting hide, and republishing restore without changing `startAt`/`endAt`.

- [ ] **Step 2: Write failing group tests**

Assert one participation per user/activity, paid member count, target-size success grants every member entitlement, deadline failure marks simulated refund and restores coupon.

- [ ] **Step 3: Write failing seckill tests**

Assert one purchase per user, zero stock blocks purchase, successful payment decrements exactly once, and repeated clicks return the same order.

- [ ] **Step 4: Run tests to verify they fail**

Run: `npm run test -- tests/unit/services/promotionService.spec.ts tests/unit/services/groupBuyService.spec.ts tests/unit/services/seckillService.spec.ts`
Expected: FAIL.

- [ ] **Step 5: Implement promotion services, countdown, public and admin views**

Persist dates unchanged; compute states from the shared time helper on read.

- [ ] **Step 6: Run tests and commit**

Run: `npm run test -- tests/unit/services/promotionService.spec.ts tests/unit/services/groupBuyService.spec.ts tests/unit/services/seckillService.spec.ts`
Expected: PASS.

```bash
git add src/services/*BuyService.ts src/services/promotionService.ts src/services/seckillService.ts src/views/user src/views/admin/promotions src/components/course tests/unit
git commit -m "feat: add group buy and seckill flows"
```

### Task 8: Learning Player, Progress, and User Center Shell

**Files:**
- Create: `src/services/learningService.ts`
- Create: `src/views/user/CourseLearningView.vue`
- Create: `src/components/course/VideoLesson.vue`, `AudioLesson.vue`, `ArticleLesson.vue`, `LearningSidebar.vue`
- Create: `src/views/user-center/UserCenterHomeView.vue`, `StudyRecordsView.vue`, `FavoritesView.vue`, `ProfileView.vue`, `PasswordView.vue`
- Modify: `src/layouts/UserCenterLayout.vue`
- Test: `tests/unit/services/learningService.spec.ts`, `tests/unit/views/CourseLearningView.spec.ts`

**Interfaces:**
- Produces: `visitChapter(userId: string, courseId: string, chapterId: string): Promise<LearningRecord>`.
- Produces: `getLearningRecord(userId: string, courseId: string): Promise<LearningRecord | null>`.
- `LearningRecord.completed` becomes true only when every current chapter ID has been visited.

- [ ] **Step 1: Write failing entitlement and completion tests**

Assert unpurchased users cannot load content, repeated chapter visits do not increase progress twice, and visiting the final unseen chapter automatically completes the course.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- tests/unit/services/learningService.spec.ts tests/unit/views/CourseLearningView.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement type-specific lesson components and learning service**

Do not add manual completion, free preview, real upload, or persisted media timestamp.

- [ ] **Step 4: Implement the user-center shell and remaining profile/favorite/study pages**

Email is read-only; profile edits are limited to nickname, avatar and gender.

- [ ] **Step 5: Run tests and typecheck**

Run: `npm run test -- tests/unit/services/learningService.spec.ts tests/unit/views/CourseLearningView.spec.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/services/learningService.ts src/views/user/CourseLearningView.vue src/components/course src/views/user-center src/layouts/UserCenterLayout.vue tests/unit
git commit -m "feat: add course learning and user center"
```

### Task 9: Question Bank, Exam Authoring, Taking, and Scoring

**Files:**
- Create: `src/services/questionService.ts`, `examService.ts`, `gradingService.ts`
- Create: `src/stores/examStore.ts`
- Create: `src/views/admin/exams/QuestionListView.vue`, `QuestionCreateView.vue`, `ExamListAdminView.vue`, `ExamCreateView.vue`, `ExamDetailAdminView.vue`
- Create: `src/views/user/ExamListView.vue`, `ExamDetailView.vue`, `ExamTakingView.vue`
- Create: `src/views/user-center/ExamRecordsView.vue`
- Test: `tests/unit/services/gradingService.spec.ts`, `examService.spec.ts`, `tests/unit/views/ExamTakingView.spec.ts`

**Interfaces:**
- Produces: `createQuestion(input: CreateQuestionInput): Promise<Question>` with 2–6 options and fixed score.
- Produces: `createExam(input: CreateExamInput): Promise<Exam>` where total equals selected question scores and snapshots are stored.
- Produces: `gradeExam(exam: Exam, answers: ExamAnswers): ExamResult`.
- Produces: `submitExam(userId: string, examId: string, answers: ExamAnswers): Promise<ExamAttempt>` idempotently.

- [ ] **Step 1: Write failing question and exam-authoring tests**

Assert single choice has exactly one correct option, multi choice at least two, 2–6 option bounds, immutable score during authoring, total auto-sum, and pass score bounds.

- [ ] **Step 2: Write failing grading tests**

```ts
expect(gradeQuestion(multi, ['A', 'C'])).toBe(multi.score)
expect(gradeQuestion(multi, ['A'])).toBe(0)
expect(gradeQuestion(multi, ['A', 'B', 'C'])).toBe(0)
```

- [ ] **Step 3: Write the race/idempotency test**

Submit once from timer expiry and once from manual action; assert one stored attempt and one result.

- [ ] **Step 4: Run tests to verify they fail**

Run: `npm run test -- tests/unit/services/gradingService.spec.ts tests/unit/services/examService.spec.ts tests/unit/views/ExamTakingView.spec.ts`
Expected: FAIL.

- [ ] **Step 5: Implement exam services, snapshots, admin authoring, user taking and record views**

After submit, immediately render score, pass/fail, user answers, correct answers and explanations.

- [ ] **Step 6: Run tests and commit**

Run: `npm run test -- tests/unit/services/gradingService.spec.ts tests/unit/services/examService.spec.ts tests/unit/views/ExamTakingView.spec.ts`
Expected: PASS.

```bash
git add src/services/questionService.ts src/services/examService.ts src/services/gradingService.ts src/stores/examStore.ts src/views/admin/exams src/views/user src/views/user-center/ExamRecordsView.vue tests/unit
git commit -m "feat: add exams and exact-match grading"
```

### Task 10: Community, Flat Replies, and Blocked Words

**Files:**
- Create: `src/services/communityService.ts`, `blockedWordService.ts`
- Create: `src/views/user/CommunityListView.vue`, `CommunityDetailView.vue`, `CommunityCreateView.vue`
- Create: `src/components/community/PostCard.vue`, `CommentThread.vue`, `ReplyComposer.vue`
- Create: `src/views/user-center/MyPostsView.vue`
- Create: `src/views/admin/community/BlockedWordsAdminView.vue`
- Test: `tests/unit/services/communityService.spec.ts`, `blockedWordService.spec.ts`, `tests/unit/views/CommunityDetailView.spec.ts`

**Interfaces:**
- Produces: `publishPost(userId: string, content: string, image?: string): Promise<Post>`.
- Produces: `togglePostLike(postId: string, userId: string): Promise<boolean>` and `deletePost(postId: string, userId: string): Promise<void>`.
- Produces: `addComment(postId: string, userId: string, content: string): Promise<Comment>`.
- Produces: `addReply(commentId: string, targetUserId: string, userId: string, content: string): Promise<Reply>`.
- Produces: `deleteComment(commentId: string, userId: string): Promise<void>` and cascading reply removal.
- Produces: `findBlockedWords(content: string): string[]` using case-insensitive contains matching.

- [ ] **Step 1: Write failing blocked-word tests**

Assert post, comment and reply rejection; English case-insensitive matching; multiple hit list; disabled word ignored.

- [ ] **Step 2: Write failing reply and cascade tests**

Assert replies target any participant but remain under root comment, guest mutations reject, guest comment and reply entries redirect to login with the current post-detail URL and return there after login, the guest reply entry matches the signed-in reply entry visually, post likes toggle without duplicates, users can delete only their own posts, deleting root comments deletes every child, and deleting one reply leaves siblings.

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm run test -- tests/unit/services/communityService.spec.ts tests/unit/services/blockedWordService.spec.ts tests/unit/views/CommunityDetailView.spec.ts`
Expected: FAIL.

- [ ] **Step 4: Implement services, information-feed pages, flat reply component, my-posts and admin blocked-word view**

Posts have no title and no category. Guest pages omit mutation controls rather than displaying disabled composers, except that comment and reply entries remain visible as login entry points. The reply entry uses the same presentation as it does for signed-in users; do not render a guest-specific reply button. Clicking either entry routes to `/login?redirect=...` with the current post-detail URL; successful user login returns to that page before commenting or replying.

- [ ] **Step 5: Run tests**

Run: `npm run test -- tests/unit/services/communityService.spec.ts tests/unit/services/blockedWordService.spec.ts tests/unit/views/CommunityDetailView.spec.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/services/communityService.ts src/services/blockedWordService.ts src/views/user src/components/community src/views/user-center/MyPostsView.vue src/views/admin/community tests/unit
git commit -m "feat: add community replies and blocked words"
```

### Task 11: Admin Navigation, Dashboard, and Cross-Domain State Controls

**Files:**
- Create: `src/components/admin/AdminSidebar.vue`, `AdminHeader.vue`, `StatusTag.vue`, `EmptyState.vue`
- Create: `src/views/admin/AdminDashboardView.vue`
- Modify: `src/layouts/AdminLayout.vue`, all admin list views, `src/router/routes.ts`
- Test: `tests/unit/components/AdminSidebar.spec.ts`, `tests/unit/views/AdminDashboardView.spec.ts`, `tests/unit/views/AdminActions.spec.ts`

**Interfaces:**
- Consumes: public services from Tasks 5–10; admin views must not bypass them.
- Produces: complete admin navigation for courses, group buys, seckills, questions, exams, blocked words and coupons.

- [ ] **Step 1: Write failing navigation and status-action tests**

Assert all required entries exist, active promotion actions disable, downlisting remains available during an active promotion, and empty tables provide a relevant create action.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- tests/unit/components/AdminSidebar.spec.ts tests/unit/views/AdminDashboardView.spec.ts tests/unit/views/AdminActions.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement admin shell, dashboard summaries, consistent tables/forms/status tags**

Dashboard uses existing domain counts only; do not invent analytics, revenue charts, user management or moderation features.

- [ ] **Step 4: Verify every admin route loads directly**

Add a parameterized component test over all `/admin` route records and assert no route renders a placeholder.

- [ ] **Step 5: Run tests and typecheck**

Run: `npm run test -- tests/unit/components/AdminSidebar.spec.ts tests/unit/views/AdminDashboardView.spec.ts tests/unit/views/AdminActions.spec.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/admin src/views/admin/AdminDashboardView.vue src/layouts/AdminLayout.vue src/views/admin src/router/routes.ts tests/unit
git commit -m "feat: complete admin workbench"
```

### Task 12: E2E Flows, Responsive Review, Reset Tool, and Production Build

**Files:**
- Create: `src/components/common/DemoResetButton.vue`
- Create: `tests/e2e/auth-purchase.spec.ts`, `promotion.spec.ts`, `coupon.spec.ts`, `exam.spec.ts`, `community.spec.ts`, `learning.spec.ts`
- Create: `tests/e2e/helpers/demo.ts`
- Modify: `src/app/createApp.ts`, `src/styles/user-theme.scss`, `src/styles/admin-theme.scss`
- Create: `README.md`

**Interfaces:**
- Consumes: `resetDemoData()` from Task 2 and all user-visible flows.
- Produces: development-only demo reset control and repeatable Playwright setup.

- [ ] **Step 1: Write the six failing E2E specifications**

Cover: login redirect and purchase; join-to-success group plus seckill stock; claim/use coupon; one-shot exam with explanation; blocked post/comment/reply; visit all chapters and auto-complete.

- [ ] **Step 2: Run E2E to establish failures**

Run: `npm run test:e2e`
Expected: at least one failure per unintegrated flow or missing reset helper.

- [ ] **Step 3: Implement the development-only reset control and deterministic E2E seed helper**

The reset button must be tree-shaken or hidden when `import.meta.env.PROD` is true.

- [ ] **Step 4: Run desktop and mobile Playwright projects**

Run: `npm run test:e2e`
Expected: all E2E tests PASS at desktop and 360px mobile for user flows; admin tests run desktop only.

- [ ] **Step 5: Run the complete verification suite**

Run: `npm run lint && npm run typecheck && npm run test && npm run test:e2e && npm run build`
Expected: all commands exit 0 and `dist/` is generated.

- [ ] **Step 6: Review scope and accessibility**

Verify no excluded nav items exist, no public card uses default Element Plus styling, keyboard focus is visible, statuses include text, reduced-motion is respected, and narrow pages do not horizontally overflow except admin tables.

- [ ] **Step 7: Document demo accounts and reset behavior**

README must list `admin@example.com / abc12345`, `user@example.com / abc12345`, npm scripts, local-only limitations and reset instructions.

- [ ] **Step 8: Commit**

```bash
git add src/components/common/DemoResetButton.vue src/app src/styles tests/e2e README.md
git commit -m "test: verify complete static education flows"
```

## Final Verification

- [ ] Confirm every route in design spec section 7 resolves to a real view.
- [ ] Confirm every design-spec requirement maps to Tasks 1–12.
- [ ] Run `npm run lint && npm run typecheck && npm run test && npm run test:e2e && npm run build`.
- [ ] Inspect `dist/` using a static server and directly reload nested routes; configure history fallback for deployment.
- [ ] Review `localStorage` keys and ensure no unversioned production key remains.
- [ ] Confirm the app performs no network request in normal operation.

