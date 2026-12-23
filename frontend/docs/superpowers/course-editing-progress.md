# SDD ledger — plan: docs/superpowers/plans/2026-11-06-course-editing-enhancements.md

Scope: execute all four tasks from the confirmed plan inline.

Ruling: the workspace has no Git metadata and `.superpowers/sdd` is not writable, so execution occurs in place and this tracked document replaces the skill-owned ledger — AGENTS.md forbids initializing Git without an explicit request — cost if wrong: there is test evidence but no isolated branch, BASE range, or commits.

Pre-flight: Task 1 produces sanitized HTML and `ImageUploadAdapter`; Task 3 consumes both in `CourseEditor` and article chapters — interfaces match `string` HTML and `Promise<string>` URL.

Pre-flight: Task 2 produces update/delete/move service methods and Store actions; Task 3 consumes returned `Course` values — interfaces preserve the current Store replacement pattern.

Pre-flight: Task 1 produces `RichTextContent`; Task 4 consumes sanitized HTML in the public detail — no chapter body is routed through that renderer.

Pre-flight: Task 4 admin-route isolation also removes the user-site link, matching the final browser comment and avoiding a contradictory admin navigation escape.

Task 1: complete (tests: focused 8/8; full suite 73/73; commands: `npm run test -- tests/unit/utils/richText.spec.ts tests/unit/services/imageUploadService.spec.ts tests/unit/components/RichTextEditor.spec.ts`, `npm run test`).

Task 2: complete (tests: focused 16/16; full suite 84/84; commands: `npm run test -- tests/unit/services/courseService.spec.ts tests/unit/utils/money.spec.ts`, `npm run test`).

Task 3: complete (tests: focused 13/13; full suite 92/92; typecheck passed; commands: `npm run test -- tests/unit/components/AutoResizeTextarea.spec.ts tests/unit/components/CourseEditor.spec.ts tests/unit/views/AdminCourseViews.spec.ts`, `npm run test`, `npm run typecheck`).

Task 4: complete (tests: focused 13/13; full suite 94/94; `typecheck`, `lint`, and production `build` passed; browser QA confirmed downlisted field permissions, rich-text image/table controls, chapter actions, removed user-site link, and admin `/` redirect to `/admin`).

Ruling: production build reports a non-blocking 628.14 kB JavaScript chunk-size warning after adding Tiptap; code splitting is deferred because it is a performance optimization outside the confirmed behavior scope — cost if wrong: slower first load, with no functional or offline failure.

Final independent review: 0 Critical and 5 Important findings. All Important findings were fixed with regression tests: stable Tiptap v-model/table selection, mutation forms remain mounted, permanent post-first-chapter type lock, phase-one local-image enforcement, and link toolbar controls.

Final verification after review fixes: focused 32/32; full Vitest 99/99; `npm run typecheck`, `npm run lint`, and `npm run build` passed. `npm run test:e2e` could not run because the repository contains no Playwright test files (`No tests found`); browser QA covered the changed admin flow and route isolation.
