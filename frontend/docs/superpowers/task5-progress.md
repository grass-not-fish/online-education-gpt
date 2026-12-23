# SDD ledger — plan: docs/superpowers/plans/2026-11-05-online-education-ui-implementation.md

Scope: execute Task 5 only, as explicitly requested.

Ruling: the workspace has no Git metadata, so worktree creation, task-start BASE capture, commits, review-package generation, and task-done commit-range recording are unavailable — AGENTS.md explicitly says not to initialize Git unless requested — cost if wrong: this task has filesystem/test evidence but no isolated branch or commit history.

Ruling: the skill-owned `.superpowers/sdd` directory is not writable in this sandbox, so this ledger is stored at `docs/superpowers/task5-progress.md` — cost if wrong: tooling cannot auto-discover the ledger, but the execution record remains in the repository.

Pre-flight: Task 2 produces versioned localStorage access and Task 5 consumes it through `versionedStorage`; current keys and canonical course/favorite seeds are present and structurally compatible.

Pre-flight: Task 4 produces the public `CourseCard` visual primitive and Task 5 consumes it in the catalog; its route links and branded card styling are available.

Task 5: Ruling: the public detail page needs an entitlement query although the plan's interface list omits it — add a narrowly scoped course-service access check so the view does not read orders directly, preserving View -> Service -> Repository — cost if wrong: Task 8 may later rename or wrap this helper.

Task 5 design: reuse the existing navy/blue/gold tokens and display/body typography; catalog uses a quiet editorial heading and filter rail, detail uses the chapter rail as the signature element, and admin pages remain dense and task-focused.

Task 5: Ruling: `zhixu.orders.v1` needs a domain-specific validator because the existing structural validator treats a legal regular-order `promotionId: null` as incompatible with the group-buy seed — add the validator at the repository boundary rather than bypassing validation in courseService — cost if wrong: future order fields must be added to this validator when the storage version changes.
