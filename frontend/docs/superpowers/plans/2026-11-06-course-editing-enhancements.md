# Course Editing Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Task 5 course administration into a production-oriented editing workflow with API-ready Tiptap rich text, precise prices, status-scoped course editing, chapter maintenance, and administrator navigation isolation.

**Architecture:** Tiptap remains a view-layer editor whose external value is sanitized HTML. Image storage is hidden behind an `ImageUploadAdapter`, so the local Data URL implementation can be replaced by an API uploader in phase two without changing course models or editor consumers. Course edit permissions, name limits, chapter mutation, and money conversion remain in services/utilities; views only collect input and invoke Store/Service actions.

**Tech Stack:** Vue 3 `<script setup>`, TypeScript strict mode, Pinia, Vue Router, Tiptap OSS, DOMPurify, SCSS, Vitest, Vue Test Utils.

**Spec:** `docs/superpowers/specs/2026-11-06-course-editing-enhancements-design.md`

## Global Constraints

- Preserve `View / Component -> Store / Service -> Repository -> Mock seed / localStorage`.
- Phase one must not send business network requests or perform real image uploads.
- Use Tiptap OSS only; do not integrate Tiptap Cloud, collaboration, AI, or paid templates.
- Persist monetary values as integer cents and rich text as sanitized HTML strings.
- Draft courses may edit all basic fields, except type after the first chapter; downlisted courses may edit instructor, cover, summary, and description only; published courses are read-only.
- Draft and downlisted courses may delete and reorder chapters; published courses may not.
- Course titles are limited to 40 characters and chapter titles to 60 characters.
- The repository has no Git metadata; do not initialize Git or add commit steps.

## Review Focus

- Malicious pasted HTML, unsafe URL protocols, remote images, and event attributes must be removed while allowed formatting and table structure survive; Task 1 tests this.
- Invalid/oversized images and upload failures must preserve existing editor content and display an actionable error; Task 1 tests this.
- Crafted calls must not bypass draft/downlisted/published edit permissions or the post-first-chapter type lock; Task 2 tests this.
- Deleting and moving the first/last/only chapter must leave continuous, unique `order` values; Task 2 tests this.
- An authenticated administrator reaching `/` through browser back/history must remain in the admin area without affecting user navigation; Task 4 tests this.

---

### Task 1: API-Ready Tiptap Editor Foundation

**Files:**
- Modify: `package.json`, `package-lock.json`
- Create: `src/components/editor/RichTextEditor.vue`, `src/components/editor/RichTextContent.vue`
- Create: `src/services/imageUploadService.ts`
- Create: `src/utils/richText.ts`
- Test: `tests/unit/components/RichTextEditor.spec.ts`, `tests/unit/services/imageUploadService.spec.ts`, `tests/unit/utils/richText.spec.ts`

**Interfaces:**
- Produces: `interface ImageUploadAdapter { upload(file: File): Promise<string> }`.
- Produces: `localImageUploadAdapter` accepting PNG/JPEG/WebP up to 2 MB and returning a Data URL.
- Produces: `sanitizeRichText(html: string, imagePolicy?: 'local' | 'api'): string`.
- Produces: `RichTextEditor` with `modelValue: string`, `uploadAdapter?: ImageUploadAdapter`, and `update:modelValue`.
- Produces: `RichTextContent` for read-only rendering of already-sanitized HTML.

- [ ] **Step 1: Install the approved OSS dependencies**

Run: `npm install @tiptap/vue-3 @tiptap/pm @tiptap/starter-kit @tiptap/extension-image @tiptap/extension-table @tiptap/extension-link dompurify`

Expected: dependencies and `package-lock.json` update without adding Tiptap Cloud packages.

- [ ] **Step 2: Write failing sanitizer and upload-adapter tests**

Assert that scripts, event attributes, `javascript:` links, iframes and disallowed image sources are removed; headings, lists, links, tables and permitted image URLs remain. Assert invalid type, files larger than 2 MB, and read failures reject with user-facing messages while a valid file returns a Data URL.

- [ ] **Step 3: Write failing editor behavior tests**

Assert HTML emits through `update:modelValue`, a fake upload adapter's returned URL becomes the image node, upload rejection displays an error without clearing content, `insertTable({ rows, cols })` creates a table, and the toolbar runs `addRowAfter()` / `addColumnAfter()` only while the selection is inside a table and below 20 × 20.

- [ ] **Step 4: Run the Task 1 tests and verify RED**

Run: `npm run test -- tests/unit/utils/richText.spec.ts tests/unit/services/imageUploadService.spec.ts tests/unit/components/RichTextEditor.spec.ts`

Expected: FAIL because the utilities and editor do not exist.

- [ ] **Step 5: Implement the sanitizer, upload adapter, Tiptap editor and renderer**

Use Tiptap StarterKit, Image, Link and TableKit. Keep upload logic outside the component through `ImageUploadAdapter`; sanitize at editor output and again before Service persistence. Toolbar actions include headings, bold, italic, lists, links, image, initial table insertion, add row below, add column right, undo and redo.

- [ ] **Step 6: Run Task 1 tests**

Run: `npm run test -- tests/unit/utils/richText.spec.ts tests/unit/services/imageUploadService.spec.ts tests/unit/components/RichTextEditor.spec.ts`

Expected: PASS.

### Task 2: Course Editing Rules, Money Input, and Chapter Mutations

**Files:**
- Modify: `src/services/courseService.ts`, `src/stores/courseStore.ts`, `src/utils/money.ts`
- Test: `tests/unit/services/courseService.spec.ts`, `tests/unit/utils/money.spec.ts`

**Interfaces:**
- Produces: `COURSE_TITLE_MAX_LENGTH = 40`, `CHAPTER_TITLE_MAX_LENGTH = 60`.
- Produces: `sanitizeMoneyInput(value: string): string` and `parseMoneyInput(value: string): number`.
- Produces: `updateCourse(id: string, input: UpdateCourseInput): Promise<Course>`.
- Produces: `deleteChapter(courseId: string, chapterId: string): Promise<Course>`.
- Produces: `moveChapter(courseId: string, chapterId: string, direction: 'up' | 'down'): Promise<Course>`.

- [ ] **Step 1: Write failing money and length-boundary tests**

Assert the input sanitizer keeps one decimal point and at most two decimals, removes all other characters, and converts values such as `10.075` only after the input becomes `10.07`. Assert 40/60 characters succeed and 41/61 reject with explicit messages.

- [ ] **Step 2: Write failing status-scoped update tests**

Assert draft updates every basic field; a draft with chapters rejects type changes; downlisted updates instructor/cover/summary/description but rejects title/type/price changes; published rejects every update. Assert descriptions are sanitized before storage.

- [ ] **Step 3: Write failing chapter delete and move tests**

Assert draft/downlisted courses can delete and move; published courses reject both; first-up and last-down are stable no-ops or explicit validation results; all stored orders are continuous from 1 after every mutation.

- [ ] **Step 4: Run Task 2 tests and verify RED**

Run: `npm run test -- tests/unit/services/courseService.spec.ts tests/unit/utils/money.spec.ts`

Expected: FAIL on missing update/delete/move and input functions.

- [ ] **Step 5: Implement service rules and Store actions**

Keep all status checks and cross-field comparisons in `courseService`; the Store only mirrors returned courses and keeps mutation errors local to the active form.

- [ ] **Step 6: Run Task 2 tests**

Run: `npm run test -- tests/unit/services/courseService.spec.ts tests/unit/utils/money.spec.ts`

Expected: PASS.

### Task 3: Reusable Course Form and Admin Editing Workflow

**Files:**
- Create: `src/components/common/AutoResizeTextarea.vue`
- Modify: `src/components/course/CourseEditor.vue`
- Modify: `src/views/admin/courses/CourseCreateView.vue`, `src/views/admin/courses/CourseDetailAdminView.vue`
- Test: `tests/unit/components/AutoResizeTextarea.spec.ts`, `tests/unit/components/CourseEditor.spec.ts`, `tests/unit/views/AdminCourseViews.spec.ts`

**Interfaces:**
- `CourseEditor` consumes an optional `course: Course`; create mode exposes all fields, draft edit mode exposes all permitted fields, and downlisted edit mode exposes instructor/cover/summary/description.
- `AutoResizeTextarea` consumes `modelValue`, emits `update:modelValue`, uses `resize: none`, and synchronizes height with `scrollHeight` after mount/input/model changes.

- [ ] **Step 1: Write failing price-input and auto-height component tests**

Assert original/sale price controls use text inputs with `inputmode="decimal"`, reject letters/extra dots/third decimal digits, and emit integer cents. Assert summary has no resize affordance and height grows after input and when an existing value loads.

- [ ] **Step 2: Write failing create/edit field tests**

Assert create and draft edit render every basic field with existing values; type is disabled after a chapter exists; downlisted exposes instructor/cover/summary/description but not title/type/prices; character counters and `maxlength` use 40 and 60.

- [ ] **Step 3: Write failing chapter-admin interaction tests**

Assert article chapters use `RichTextEditor`, delete requires only the existing button action (no history removal), up/down controls update visible order, published courses show a read-only explanation, and mutation validation keeps the form mounted.

- [ ] **Step 4: Run Task 3 tests and verify RED**

Run: `npm run test -- tests/unit/components/AutoResizeTextarea.spec.ts tests/unit/components/CourseEditor.spec.ts tests/unit/views/AdminCourseViews.spec.ts`

Expected: FAIL.

- [ ] **Step 5: Implement the reusable form and admin workflow**

Use the same course form for creation and editing. After creation, route to the detail page where the form remains available. Keep course summary as auto-growing plain text and description/article content as Tiptap HTML.

- [ ] **Step 6: Run Task 3 tests**

Run: `npm run test -- tests/unit/components/AutoResizeTextarea.spec.ts tests/unit/components/CourseEditor.spec.ts tests/unit/views/AdminCourseViews.spec.ts`

Expected: PASS.

### Task 4: Public Rendering, Admin Navigation Isolation, and Final Verification

**Files:**
- Modify: `src/views/user/CourseDetailView.vue`
- Modify: `src/router/guard.ts`
- Modify: `src/layouts/AdminLayout.vue`
- Test: `tests/unit/views/CourseDetailView.spec.ts`, `tests/unit/router/guard.spec.ts`
- Test: `tests/unit/app/AppShell.spec.ts`
- Modify: `docs/superpowers/task5-progress.md`

**Interfaces:**
- Consumes: sanitized course-description HTML through `RichTextContent`.
- Produces: an auth guard rule that maps every non-admin destination for an authenticated administrator back to `/admin`, excluding the active admin route tree.

- [ ] **Step 1: Write failing public-rendering and admin-history tests**

Assert sanitized headings/lists/tables render in the public description, unsafe markup never renders, and chapter body content remains absent for unentitled users. Assert an authenticated administrator navigating or going back to `/`, `/courses/:id`, `/login`, or `/user` lands on `/admin`, while a normal user keeps existing behavior. Assert the admin layout no longer renders a “查看用户端” link.

- [ ] **Step 2: Run Task 4 tests and verify RED**

Run: `npm run test -- tests/unit/views/CourseDetailView.spec.ts tests/unit/router/guard.spec.ts tests/unit/app/AppShell.spec.ts`

Expected: FAIL.

- [ ] **Step 3: Implement read-only rich text rendering and the administrator guard**

Do not use raw unsanitized `v-html`. Avoid redirect loops for `/admin` and `/admin/login`; administrator post-login behavior remains `/admin`. Remove the admin sidebar's user-site link and its unused styles.

- [ ] **Step 4: Run focused tests, then the complete verification suite**

Run: `npm run test -- tests/unit/views/CourseDetailView.spec.ts tests/unit/router/guard.spec.ts tests/unit/app/AppShell.spec.ts`

Run: `npm run typecheck && npm run lint && npm run test && npm run build`

Expected: every command exits 0.

- [ ] **Step 5: Perform browser visual verification**

Inspect create, draft edit, downlisted edit, published read-only, article rich-text/table editing, public course detail, and 360px public layout. Confirm no unexpected horizontal overflow; management tables may scroll only on narrow admin layouts.

- [ ] **Step 6: Record completion evidence**

Append RED→GREEN commands, final verification counts, rulings, and any deferred minor findings to `docs/superpowers/task5-progress.md` because Git history is unavailable.

## Self-Review Result

- Spec coverage: all confirmed requirements map to Tasks 1–4.
- Interface consistency: editor outputs HTML, upload adapter returns a URL, services accept cents, and Store methods return updated `Course` objects.
- Proportion: four independently testable tasks; no unrelated Task 6+ checkout/learning implementation included.
- Known non-goals preserved: no real phase-one upload, backend, collaboration, table cell merging, image cropping, or published-course mutation.
