# SDD ledger — plan: docs/superpowers/plans/2026-11-06-admin-course-workflow.md

Ruling: 仓库不存在 Git 元数据，无法创建 worktree、计算 BASE/HEAD 或运行依赖提交范围的 task-start/task-done 脚本；按 AGENTS.md 不初始化 Git，改为在当前工作区执行，并为每个任务记录实际测试命令与结果 — 若判断错误，代价是缺少提交级隔离与回滚点，但不会改变产品实现和测试门槛。

Pre-flight: Task 2 produces `ConfirmActionDialog.request`, consumed by Task 3; interface matches the plan.
Pre-flight: Task 3 produces the shared course workspace, modified by Task 5; Task 5 must retain Task 3 confirmation and routing behavior.
Pre-flight: Task 4 produces `normalizePastedRichText`, consumed by `RichTextEditor.vue`; interface matches the plan.

Task 1: complete (tests: `npm run test -- tests/unit/layouts/AdminLayout.spec.ts` -> 1 file, 5 tests passed).
Task 2: complete (tests: `npm run test -- tests/unit/components/ConfirmActionDialog.spec.ts` -> 1 file, 3 tests passed).
Task 3: complete (tests: `npm run test -- tests/unit/views/AdminCourseViews.spec.ts tests/unit/app/AppShell.spec.ts tests/unit/services/courseService.spec.ts` -> 3 files, 31 tests passed).
Task 3: Ruling: 已由路由和测试完全替换的旧课程创建/详情文件因编辑工具无法删除而保留为未引用文件；不使用其他写入方式绕过 apply_patch 约束 — 若判断错误，代价是仓库中保留两份不可达旧实现，但运行时只加载统一工作区。
Task 4: complete (tests: `npm run test -- tests/unit/utils/richText.spec.ts tests/unit/components/RichTextEditor.spec.ts` -> 2 files, 9 tests passed).
Task 5: complete (tests: `npm run test -- tests/unit/views/LoginView.spec.ts tests/unit/views/RegisterView.spec.ts tests/unit/components/CourseEditor.spec.ts tests/unit/components/RichTextEditor.spec.ts tests/unit/views/AdminCourseViews.spec.ts` -> 5 files, 30 tests passed).
Ruling: 用户在浏览器复核后将课程工作流从同页同时展示改为同一组件内的两个互斥步骤；采用 `?step=chapters` 保持既定路由范围，并在章节步骤增加“上一步” — 若判断错误，代价是章节步骤依赖查询参数而不是独立路由记录。
Final: fixed shared workspace retaining a previous course when navigating to create mode — `clears the previous course when the shared workspace moves to create mode` RED→GREEN.
Final: incorporated the user-requested two-step course workflow — focused course view tests 20/20, full suite 118/118.
Task 6: complete (`npm run test` -> 23 files, 118 tests passed; `npm run typecheck` -> exit 0; `npm run lint` -> exit 0; `npm run build` -> exit 0). No `tests/e2e` directory exists. Latest browser visual recheck was unavailable because the local page returned connection refused.
Final review: self-review (subagent dispatch prohibited by active collaboration instructions). No Critical or Important findings remain; browser-only visual recheck is reported as unverified.

