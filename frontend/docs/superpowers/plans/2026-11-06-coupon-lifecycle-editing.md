# Coupon Lifecycle and Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add editable disabled coupon templates, confirmed creation and lifecycle controls, with permanent invalidation and re-claiming in later activation cycles.

**Architecture:** Keep coupon mutations in `couponService` under the existing commerce lock. Add an optional activation generation to templates and claims so legacy `zhixu.coupons.v1` data remains readable while new enable cycles can distinguish historical claims. Reuse the existing coupon form for create/edit and the shared confirmation dialog for every mutating admin action.

**Tech Stack:** Vue 3 `<script setup>`, TypeScript, Vue Router, localStorage repositories, Vitest, Vue Test Utils.

**Spec:** `docs/superpowers/specs/2026-11-06-coupon-lifecycle-editing-design.md`

## Global Constraints

- Preserve `View / Component -> Store / Service -> Repository -> Mock seed / localStorage`.
- Do not add network requests or dependencies.
- Keep persisted amounts as integer cents and dates as stored ISO strings.
- Preserve legacy coupon data; new activation fields must be optional and normalized by the service rather than forcing a destructive storage reset.
- All coupon writes use `withLocalLock('commerce', ...)`.
- Follow 2-space indentation, single quotes, no semicolons, and strict TypeScript without `any`.
- The workspace is not a Git repository; skip commit commands rather than initializing Git.

## Review Focus

- A user who used a coupon in an old activation cycle can claim once in the new cycle, but cannot claim twice in that new cycle.
- Disabling during concurrent claim attempts cannot leave a newly usable claim after the template becomes disabled.
- Legacy templates and claims without activation generation remain readable and enter the correct first/legacy cycle.
- Editing a disabled template cannot accidentally enable it or revive invalidated claims.
- Concurrent enable/disable requests leave one complete template state and never partially invalidate claims.

---

### Task 1: Coupon Lifecycle Domain Rules

**Files:**
- Modify: `src/types/commerce.ts`
- Modify: `src/services/couponService.ts`
- Modify: `src/mock/seeds/commerce.ts`
- Test: `tests/unit/services/couponService.spec.ts`

**Interfaces:**
- Produces: `getCouponTemplate(id: string): Promise<CouponTemplate | null>`.
- Produces: `updateCoupon(id: string, input: UpdateCouponInput): Promise<CouponTemplate>`; rejects enabled templates.
- Produces: `setCouponEnabled(id: string, enabled: boolean): Promise<CouponTemplate>`; enabling increments `activationVersion`, disabling invalidates current `unused` and `restored` claims.
- Changes: `CreateCouponInput.enabled?: boolean` defaults to `false`.
- Changes: `CouponTemplate.activationVersion?: number`, `UserCoupon.activationVersion?: number`, and `UserCouponStatus` adds `'invalidated'` for backward-compatible local data.

- [ ] **Step 1: Write failing lifecycle tests**

Add tests asserting:

```ts
const created = await createCoupon({ ...input, enabled: undefined })
expect(created.enabled).toBe(false)

await expect(updateCoupon(enabledId, changes)).rejects.toThrow('请先停用优惠券再修改')
expect(await updateCoupon(disabledId, changes)).toMatchObject(changes)
```

Assert a disabled template can change every business field, including reducing or increasing the next activation cycle's `totalQuantity`.

- [ ] **Step 2: Write failing activation-cycle tests**

Create current-cycle `unused`, `restored`, and `used` records, disable the template, and assert unused/restored become `invalidated` while used remains used. Re-enable and assert invalidated records stay invalidated, the activation version increments, and the same user can claim one new record but a repeat returns that same new record.

- [ ] **Step 3: Write the legacy-data test**

Persist a template and claim without activation fields. Assert reading, disabling, re-enabling, and re-claiming work without resetting or deleting the legacy record.

- [ ] **Step 4: Run tests to verify RED**

Run: `npm run test -- tests/unit/services/couponService.spec.ts`
Expected: FAIL because lifecycle APIs and invalidated status do not exist.

- [ ] **Step 5: Implement lifecycle types and services**

Use these normalization rules:

- Disabled template without `activationVersion` is cycle `0`; enabled legacy template is cycle `1`.
- A legacy claim inherits its template's current normalized cycle until the first lifecycle transition.
- Before the first lifecycle transition, persist every matching legacy claim with the template's pre-transition cycle so historical `used` records cannot be mistaken for claims in a later cycle.
- Enabling a disabled template increments its normalized cycle by one.
- Claim uniqueness and issued-count checks use `(templateId, userId, activationVersion)` and exclude `invalidated` records from the current-cycle quantity.
- Claim IDs include activation version so re-claiming creates a distinct history record.

- [ ] **Step 6: Run lifecycle tests**

Run: `npm run test -- tests/unit/services/couponService.spec.ts`
Expected: PASS.

### Task 2: Admin Create, Edit, Enable, and Disable Flow

**Files:**
- Modify: `src/views/admin/coupons/CouponCreateView.vue`
- Modify: `src/views/admin/coupons/CouponListAdminView.vue`
- Modify: `src/router/routes.ts`
- Reuse: `src/components/common/ConfirmActionDialog.vue`
- Test: `tests/unit/views/CouponAdminViews.spec.ts`

**Interfaces:**
- Consumes: Task 1 lifecycle service APIs.
- Produces: `/admin/coupons/:id/edit` using `CouponCreateView`.
- Produces: admin list actions with `data-edit-coupon`, `data-enable-coupon`, and `data-disable-coupon` hooks.

- [ ] **Step 1: Write failing create-default and confirmation tests**

Assert the “创建后立即启用” checkbox is unchecked on first render. Submit valid data and assert no template is persisted before confirming; after `[data-confirm-action]` is clicked, assert the template is created and routing returns to `/admin/coupons`.

- [ ] **Step 2: Write failing edit tests**

Mount `/admin/coupons/coupon-welcome/edit`. When enabled, assert fields and save are disabled with “请先停用后编辑”. After disabling through the list/service fixture, assert every business field loads, can change, and saves only after confirmation.

- [ ] **Step 3: Write failing list lifecycle tests**

Assert enabled rows show “停用” and disabled rows show “启用” plus “编辑”. Confirm disabling and verify the status text updates; cancel a confirmation and verify storage remains unchanged.

- [ ] **Step 4: Run component tests to verify RED**

Run: `npm run test -- tests/unit/views/CouponAdminViews.spec.ts`
Expected: FAIL because edit routing, lifecycle actions, and confirmations are absent.

- [ ] **Step 5: Implement the reusable create/edit form**

Determine edit mode from `route.params.id`, load with `getCouponTemplate`, and populate the existing reactive form. Keep creation `enabled` default false. Use `ConfirmActionDialog.request()` with distinct copy for create and edit; do not call the service before confirmation resolves true.

- [ ] **Step 6: Implement list lifecycle controls and route**

Add `/admin/coupons/:id/edit`. Use confirmation copy that states disabling permanently invalidates unspent claimed coupons. Refresh the row data after successful enable/disable.

- [ ] **Step 7: Run admin component tests**

Run: `npm run test -- tests/unit/views/CouponAdminViews.spec.ts`
Expected: PASS.

### Task 3: User-Facing Invalidated State and Regression Verification

**Files:**
- Modify: `src/views/user-center/CouponsView.vue`
- Modify: `src/services/orderService.ts` only if type narrowing requires the new status
- Test: `tests/unit/views/CouponsView.spec.ts`
- Test: `tests/unit/services/orderService.spec.ts`

**Interfaces:**
- Consumes: `UserCouponStatus = 'unused' | 'used' | 'restored' | 'invalidated'`.
- Produces: “已失效” display with no “去使用” action.

- [ ] **Step 1: Write failing invalidated-display test**

Persist an invalidated claim and mount `CouponsView`. Assert “已失效” is visible and the claim has no “去使用” link.

- [ ] **Step 2: Write order regression test**

Pass an invalidated claim to `quoteOrder` and assert rejection with “优惠券不可用”. This pins the reasonable failure mode even though the existing unused/restored filter should already enforce it.

- [ ] **Step 3: Run tests to verify RED where behavior is missing**

Run: `npm run test -- tests/unit/views/CouponsView.spec.ts tests/unit/services/orderService.spec.ts`
Expected: display test FAIL; order regression may already PASS and is retained as characterization coverage.

- [ ] **Step 4: Implement invalidated status presentation**

Return “已失效” before date-based expiry checks and omit “去使用” unless the derived status is exactly “未使用”.

- [ ] **Step 5: Run targeted and full verification**

Run:

```bash
npm run test -- tests/unit/services/couponService.spec.ts tests/unit/views/CouponAdminViews.spec.ts tests/unit/views/CouponsView.spec.ts tests/unit/services/orderService.spec.ts
npm run typecheck
npm run lint
npm run test
npm run build
```

Expected: all commands exit 0. Build may retain the existing non-blocking chunk-size warning.
