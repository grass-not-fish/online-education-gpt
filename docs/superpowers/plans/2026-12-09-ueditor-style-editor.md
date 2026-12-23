# UEditor-style Editor Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Give the shared course editor a compact UEditor-style toolbar, safe font and size controls, and a preview-first multi-image upload dialog.

**Architecture:** Keep Tiptap and the existing upload API. A restricted text-style mark preserves typography; frontend and backend sanitizers accept only the agreed values. The shared editor serves course descriptions and article chapters.

**Tech Stack:** Vue 3, Tiptap 3, Vitest, NestJS, sanitize-html, Jest.

**Spec:** Approved preview in this chat, including local image upload and font/size selectors.

## Global Constraints

- Fonts: Microsoft YaHei, SimSun, SimHei, Arial, Georgia. Sizes: 12, 14, 16, 18, 24, 32 px.
- Only PNG, JPEG, WebP images up to 2 MB; upload through the existing administrator image endpoint.
- Do not change published content editing rules or introduce an image-library endpoint.
- Preserve existing link, list, table, paste, undo, and redo behavior.

## Review Focus

- Unsafe style declarations must be removed while approved font and size survive save and readback.
- Opening and canceling the image dialog must not change the document.
- One failed image must not insert a broken image or erase existing content.
- Multiple files must upload through the existing single-file adapter before insertion.
- The toolbar must remain usable at narrow widths.

### Task 1: Typography persistence

**Files:** `frontend/src/utils/richText.ts`, `frontend/src/components/editor/RichTextEditor.vue`, `backend/src/modules/courses/infrastructure/html-sanitizer.ts`, associated unit tests.

- [x] Add failing tests for approved and unsafe font styles, including content rendering.
- [x] Run targeted tests to confirm expected failures.
- [x] Implement the text-style mark and both sanitizer allowlists.
- [x] Run targeted tests to confirm passing behavior.

### Task 2: Image dialog and toolbar

**Files:** `frontend/src/components/editor/RichTextEditor.vue`, `frontend/tests/unit/components/RichTextEditor.spec.ts`.

- [x] Add failing tests for selection, upload, insertion, cancellation, and failure.
- [x] Run the targeted test to confirm expected failures.
- [x] Implement the dialog and compact toolbar with keyboard labels and responsive layout.
- [x] Run the targeted test to confirm passing behavior.

### Task 3: Integration verification

- [x] Run frontend unit suite, typecheck, lint, and build.
- [x] Run backend sanitizer tests, typecheck, lint, and relevant course tests.
- [x] Confirm the shared editor remains mounted in course description and article chapter contexts through existing component tests; inspect its rendered 420px layout and image dialog in a browser.
