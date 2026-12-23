# Admin Course Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify the admin course create/edit workspace, add consistent confirmation before data-changing actions, keep module navigation highlighted on child routes, support clean Word paste, and disable browser input suggestions.

**Architecture:** Route both course creation and course detail to one course-workspace view, with mutually exclusive basic-info and chapter steps selected by `?step=chapters`. Keep business mutations in the existing store/service chain, and add reusable UI-only confirmation and paste-normalization boundaries in shared components/utilities.

**Tech Stack:** Vue 3, TypeScript, Vue Router, Pinia, Tiptap/ProseMirror, DOMPurify, Vitest, Vue Test Utils, SCSS

**Spec:** `docs/superpowers/specs/2026-11-06-admin-course-workflow-design.md`

## Global Constraints

- The application remains a local-only frontend demo and must not add business network requests.
- Preserve `View / Component -> Store / Service -> Repository -> Mock seed / localStorage`.
- Do not change course status, type-lock, chapter-validation, or persistence rules in `courseService`.
- Confirm only operations that write business state; do not confirm login, navigation, filtering, searching, or chapter reordering.
- Do not hand-edit `src/auto-imports.d.ts` or `src/components.d.ts`.
- Use 2-space indentation, single quotes, no semicolons, and strict TypeScript without `any`.
- The repository has no Git metadata; do not initialize Git or add commit steps.

## Review Focus

- `/admin` must highlight only the dashboard, while `/admin/courses`, `/admin/courses/create`, and `/admin/courses/:id` must highlight only course management.
- Cancelling a confirmation must preserve unsaved form values and perform zero store/service writes; accepting must perform exactly one write.
- Replacing `/admin/courses/create` with the new course detail URL must retain the same workspace and allow a reload to restore the saved course.
- Word HTML containing Office classes, `mso-*` declarations, scripts, remote images, lists, and tables must keep supported semantic content without unsafe or Office-only markup.
- Disabling suggestions must not remove labels, names, input modes, required constraints, or password validation behavior.

---

### Task 1: Module-Aware Admin Navigation

**Files:**
- Modify: `src/layouts/AdminLayout.vue`
- Create: `tests/unit/layouts/AdminLayout.spec.ts`

**Interfaces:**
- Produces: `isNavigationActive(target: string, currentPath: string): boolean` as a local typed helper used by each sidebar link.
- Produces: `.is-active` and `aria-current="page"` on the single active admin navigation link.

- [ ] **Step 1: Write the failing navigation tests**

Create `tests/unit/layouts/AdminLayout.spec.ts` with parameterized routes asserting that `/admin/courses`, `/admin/courses/create`, and `/admin/courses/course-writing` activate “课程管理”; `/admin` activates only “工作台”; and `/admin/coupons/create` activates only “优惠券”.

- [ ] **Step 2: Run the navigation test and verify RED**

Run: `npm run test -- tests/unit/layouts/AdminLayout.spec.ts`

Expected: FAIL because child routes currently receive no active class or `aria-current`.

- [ ] **Step 3: Implement prefix-aware navigation state**

Use `useRoute()` in `src/layouts/AdminLayout.vue`. Match `/admin` exactly and other items by exact path or `target + '/'` prefix. Bind `is-active` and `aria-current`, and move existing active styles from `.router-link-exact-active` to `.is-active`.

- [ ] **Step 4: Run the navigation test and verify GREEN**

Run: `npm run test -- tests/unit/layouts/AdminLayout.spec.ts`

Expected: PASS with exactly one active link for every tested path.

---

### Task 2: Reusable Confirmation Dialog

**Files:**
- Create: `src/components/common/ConfirmActionDialog.vue`
- Create: `tests/unit/components/ConfirmActionDialog.spec.ts`

**Interfaces:**
- Produces: exposed method `request(options: ConfirmActionOptions): Promise<boolean>`.
- Produces: `ConfirmActionOptions = { title: string; message: string; confirmLabel: string; tone?: 'primary' | 'danger' }`.
- The returned promise resolves `true` once on confirmation and `false` once on cancellation, Escape, or backdrop dismissal.

- [ ] **Step 1: Write the failing dialog behavior tests**

Test visible title/message/button labels, focus placement, confirm resolution, cancel resolution, Escape handling, and reopening after a previous request. Assert each request resolves once.

- [ ] **Step 2: Run the dialog test and verify RED**

Run: `npm run test -- tests/unit/components/ConfirmActionDialog.spec.ts`

Expected: FAIL because the component does not exist.

- [ ] **Step 3: Implement the accessible dialog**

Implement a reusable Vue component using the native `<dialog>` element with a branded panel, explicit cancel/confirm buttons, `aria-labelledby`, visible focus styles, and a single pending resolver. Guard against double clicks and settle outstanding requests as `false` on unmount.

- [ ] **Step 4: Run the dialog test and verify GREEN**

Run: `npm run test -- tests/unit/components/ConfirmActionDialog.spec.ts`

Expected: PASS without console warnings.

---

### Task 3: Unified Course Create/Edit Workspace

**Files:**
- Create: `src/views/admin/courses/CourseWorkspaceView.vue`
- Modify: `src/router/routes.ts`
- Modify: `src/components/course/CourseEditor.vue`
- Modify: `tests/unit/views/AdminCourseViews.spec.ts`
- Modify: `tests/unit/app/AppShell.spec.ts`
- Remove after replacement: `src/views/admin/courses/CourseCreateView.vue`
- Remove after replacement: `src/views/admin/courses/CourseDetailAdminView.vue`

**Interfaces:**
- Consumes: `ConfirmActionDialog.request(options): Promise<boolean>` from Task 2.
- Consumes unchanged Pinia actions: `create`, `loadCourse`, `update`, `changeStatus`, `appendChapter`, `removeChapter`, and `reorderChapter`.
- Produces: one route component for both `/admin/courses/create` and `/admin/courses/:id`.
- Produces: `CourseEditor` prop `submitLabel?: string`, defaulting to `保存课程`.

- [ ] **Step 1: Add failing tests for the merged create flow**

Update `AdminCourseViews.spec.ts` to mount the real router route component and assert: the create page shows only basic information; cancelling “创建课程” leaves the repository unchanged; confirming creates one course; the current URL becomes `/admin/courses/:id?step=chapters`; and the chapter step exposes chapter controls plus an “上一步” action.

- [ ] **Step 2: Add failing tests for edit confirmations and overview removal**

Assert cancelling save, publish, downlist, save-chapter, and delete-chapter performs no mutation and preserves typed values. Assert confirming each action performs exactly one mutation. Verify the detail page no longer renders overview labels “课程类型 / 发布状态 / 讲师 / 报名人数”, while showing the correct “发布课程” or “下架课程” button.

- [ ] **Step 3: Run course-view tests and verify RED**

Run: `npm run test -- tests/unit/views/AdminCourseViews.spec.ts tests/unit/app/AppShell.spec.ts`

Expected: FAIL because create/detail are separate route components, actions execute directly, and the overview card still exists.

- [ ] **Step 4: Implement `CourseWorkspaceView.vue`**

Move the existing detail state and chapter UI into the new view. Derive create/edit mode from `route.params.id` and chapter mode from `route.query.step === 'chapters'`; render basic information and chapters as mutually exclusive steps.

- [ ] **Step 5: Replace the URL without leaving the workspace**

After first creation, retain the returned course in `courseStore.currentCourse`, then call `router.replace({ name: 'admin-course-detail', params: { id: course.id }, query: { step: 'chapters' } })`. Configure both route records to use the exact same `CourseWorkspaceView` component so Vue Router reuses the mounted workspace.

- [ ] **Step 6: Add confirmations to every scoped write**

Before create/save basic info/save chapter/publish/downlist/delete chapter, await `ConfirmActionDialog.request(...)`; return immediately on `false`. Disable the initiating action while its confirmed async write is pending so rapid clicks cannot duplicate requests. Keep chapter move actions immediate.

- [ ] **Step 7: Simplify the course header and status actions**

Remove the overview definition list and its styles. Render only the appropriate publish/downlist action beside or beneath the heading, while retaining the title, summary, feedback messages, and return link. Preserve published/downlisted edit restrictions from `CourseEditor` and the Service.

- [ ] **Step 8: Point both routes at the workspace and remove obsolete views**

Update `src/router/routes.ts` imports and route components. Delete the now-unused create/detail view files only after tests reference `CourseWorkspaceView.vue` and route registration remains unchanged.

- [ ] **Step 9: Run course-view tests and verify GREEN**

Run: `npm run test -- tests/unit/views/AdminCourseViews.spec.ts tests/unit/app/AppShell.spec.ts tests/unit/services/courseService.spec.ts`

Expected: PASS; all existing course invariants remain green.

---

### Task 4: Word-Aware Rich Text Paste

**Files:**
- Modify: `src/utils/richText.ts`
- Modify: `src/components/editor/RichTextEditor.vue`
- Modify: `tests/unit/components/RichTextEditor.spec.ts`
- Create or modify: `tests/unit/utils/richText.spec.ts`

**Interfaces:**
- Produces: `normalizePastedRichText(html: string, plainText: string, imagePolicy?: RichTextImagePolicy): string`.
- Consumes: existing `sanitizeRichText(html, imagePolicy)` as the final safety boundary.
- `RichTextEditor` intercepts clipboard paste only when HTML or plain text is available, inserts normalized content at the current selection, and prevents the browser default exactly once.

- [ ] **Step 1: Write failing utility tests for Word HTML**

Use a fixture containing `MsoNormal`, `MsoListParagraph`, `mso-list`, `<b>`, `<i>`, a table, a script, an event attribute, an Office namespace element, and a remote image. Assert paragraphs, strong/emphasis, list items, and table cells survive; Office classes/styles, scripts, handlers, namespace elements, and remote images do not.

- [ ] **Step 2: Write failing editor paste tests**

Dispatch a paste event with `text/html` plus `text/plain`, then assert the editor emits the normalized HTML and calls `preventDefault`. Add a plain-text-only case that escapes markup and preserves line breaks as paragraphs.

- [ ] **Step 3: Run rich-text tests and verify RED**

Run: `npm run test -- tests/unit/utils/richText.spec.ts tests/unit/components/RichTextEditor.spec.ts`

Expected: FAIL because Word normalization and paste interception are missing.

- [ ] **Step 4: Implement paste normalization**

Parse the clipboard HTML before sanitization. Convert `<b>/<i>` to `<strong>/<em>`, group consecutive Word list paragraphs into `<ul>` or `<ol>` based on their `mso-level-number-format`, remove Office namespace nodes and metadata, then pass the result through `sanitizeRichText`. For plain text, build escaped paragraphs from non-empty lines. Do not import remote or Word-embedded images.

- [ ] **Step 5: Integrate normalization with Tiptap**

Add a paste handler to `RichTextEditor.vue` that reads clipboard HTML/plain text, prevents default, calls `normalizePastedRichText`, and inserts the result with Tiptap at the current selection. Preserve existing v-model sanitization and image upload behavior.

- [ ] **Step 6: Run rich-text tests and verify GREEN**

Run: `npm run test -- tests/unit/utils/richText.spec.ts tests/unit/components/RichTextEditor.spec.ts`

Expected: PASS with existing image, table, link, and read-only sanitization tests unchanged.

---

### Task 5: Disable Browser Input Suggestions

**Files:**
- Modify: `src/views/auth/LoginView.vue`
- Modify: `src/views/auth/RegisterView.vue`
- Modify: `src/components/course/CourseEditor.vue`
- Modify: `src/views/admin/courses/CourseWorkspaceView.vue`
- Modify: `src/components/editor/RichTextEditor.vue`
- Modify: `src/components/common/AutoResizeTextarea.vue`
- Modify: `tests/unit/views/LoginView.spec.ts`
- Modify: `tests/unit/views/RegisterView.spec.ts`
- Modify: `tests/unit/components/CourseEditor.spec.ts`
- Modify: `tests/unit/components/RichTextEditor.spec.ts`

**Interfaces:**
- Every form produces `autocomplete="off"`.
- Applicable editable inputs/textareas produce `autocomplete="off"`, `autocorrect="off"`, `autocapitalize="off"`, and `spellcheck="false"` without changing validation attributes.

- [ ] **Step 1: Add failing attribute tests**

Assert auth, course, chapter, editor-toolbar, and auto-resizing textarea controls carry the required suggestion-disabling attributes. Retain assertions for `name`, `required`, `maxlength`, `inputmode`, and password type.

- [ ] **Step 2: Run focused form tests and verify RED**

Run: `npm run test -- tests/unit/views/LoginView.spec.ts tests/unit/views/RegisterView.spec.ts tests/unit/components/CourseEditor.spec.ts tests/unit/components/RichTextEditor.spec.ts tests/unit/views/AdminCourseViews.spec.ts`

Expected: FAIL because suggestion attributes are incomplete or explicitly enable auth autocomplete.

- [ ] **Step 3: Add the attributes without weakening validation**

Set form-level autocomplete off and add the applicable input/textarea attributes. Forward these attributes through `AutoResizeTextarea.vue`. Do not alter select behavior or remove semantic names and labels. Document in code only where needed that password managers may ignore browser hints.

- [ ] **Step 4: Run focused form tests and verify GREEN**

Run: `npm run test -- tests/unit/views/LoginView.spec.ts tests/unit/views/RegisterView.spec.ts tests/unit/components/CourseEditor.spec.ts tests/unit/components/RichTextEditor.spec.ts tests/unit/views/AdminCourseViews.spec.ts`

Expected: PASS with existing login, registration, money, and course validation behavior intact.

---

### Task 6: Integrated Verification

**Files:**
- Modify only if an existing relevant Playwright test requires selector updates: `tests/e2e/*.spec.ts`

**Interfaces:**
- Consumes all deliverables from Tasks 1–5.
- Produces no new business behavior.

- [ ] **Step 1: Run the complete unit/component suite**

Run: `npm run test`

Expected: all tests PASS with no unreported warnings or failures.

- [ ] **Step 2: Run static verification**

Run: `npm run typecheck`

Expected: exit code 0.

Run: `npm run lint`

Expected: exit code 0 with zero warnings.

- [ ] **Step 3: Run relevant browser flows**

First list existing Playwright specs. If a course/admin flow exists, run that spec and verify create-in-place, confirmation cancel/accept, child-route navigation highlighting, and direct reload of the resulting detail URL. If no relevant spec exists, report that browser automation coverage was unavailable rather than inventing unrelated E2E scope.

- [ ] **Step 4: Build the production bundle**

Run: `npm run build`

Expected: exit code 0 and `dist/` generated.

- [ ] **Step 5: Manual browser inspection**

At desktop admin width, verify the overview content is absent, status action remains visible, the confirmation dialog is keyboard usable, Word paste produces clean content, and create-to-detail URL replacement has no visible page transition or lost input.

