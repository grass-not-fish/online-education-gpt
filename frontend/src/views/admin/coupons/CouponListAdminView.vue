<script setup lang="ts">
import { onMounted, ref } from 'vue'

import EmptyState from '@/components/admin/EmptyState.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import ConfirmActionDialog, {
  type ConfirmActionOptions,
} from '@/components/common/ConfirmActionDialog.vue'
import {
  listCouponTemplates,
  setCouponEnabled,
} from '@/services/couponService'
import { listAllAdminCourses } from '@/services/courseService'
import type { CouponTemplate } from '@/types/commerce'
import type { Course } from '@/types/course'

type ConfirmDialogInstance = InstanceType<typeof ConfirmActionDialog> & {
  request: (options: ConfirmActionOptions) => Promise<boolean>
}

const coupons = ref<CouponTemplate[]>([])
const courses = ref<Course[]>([])
const loading = ref(true)
const actionPending = ref(false)
const errorMessage = ref('')
const confirmation = ref<ConfirmDialogInstance | null>(null)

onMounted(async () => {
  try {
    ;[coupons.value, courses.value] = await Promise.all([listCouponTemplates(), listAllAdminCourses()])
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '优惠券读取失败' }
  finally { loading.value = false }
})

const getCourseNames = (courseIds: string[]): string =>
  courseIds
    .map((courseId) => courses.value.find((course) => course.id === courseId)?.title)
    .filter((title): title is string => Boolean(title))
    .join('、') || '暂无可识别课程'

const changeEnabled = async (coupon: CouponTemplate, enabled: boolean) => {
  if (actionPending.value) return
  const confirmed = await confirmation.value?.request({
    title: enabled ? '启用优惠券' : '停用优惠券',
    message: enabled
      ? `确认启用“${coupon.name}”吗？用户可在新批次重新领取。`
      : `确认停用“${coupon.name}”吗？所有尚未使用的已领取优惠券将永久失效。`,
    confirmLabel: enabled ? '确认启用' : '确认停用',
    tone: enabled ? 'primary' : 'danger',
  })
  if (!confirmed) return

  actionPending.value = true
  errorMessage.value = ''
  try {
    const updated = await setCouponEnabled(coupon.id, enabled)
    coupons.value = coupons.value.map((item) =>
      item.id === updated.id ? updated : item,
    )
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '优惠券状态更新失败'
  } finally {
    actionPending.value = false
  }
}
</script>

<template>
  <section>
    <header class="admin-page-heading"><div><p>营销活动</p><h1>优惠券</h1><span>固定金额抵扣，每个模板每位用户限领一张。</span></div><RouterLink to="/admin/coupons/create">创建优惠券</RouterLink></header>
    <p v-if="loading" class="admin-state" role="status">正在读取优惠券…</p>
    <p v-if="errorMessage" class="admin-error" role="alert">{{ errorMessage }}</p>
    <div v-else-if="coupons.length" class="admin-table-wrap"><table><thead><tr><th>名称</th><th>抵扣金额</th><th>适用课程</th><th>发放总量</th><th>有效期</th><th>状态</th><th>操作</th></tr></thead><tbody><tr v-for="coupon in coupons" :key="coupon.id"><td><strong>{{ coupon.name }}</strong><small>{{ coupon.id }}</small></td><td>¥{{ (coupon.amount / 100).toFixed(2) }}</td><td class="course-names">{{ getCourseNames(coupon.courseIds) }}</td><td>{{ coupon.totalQuantity }}</td><td>{{ coupon.startAt.slice(0,10) }} 至 {{ coupon.endAt.slice(0,10) }}</td><td><StatusTag :label="coupon.enabled ? '已启用' : '已停用'" :tone="coupon.enabled ? 'success' : 'neutral'" /></td><td><div class="row-actions"><button v-if="coupon.enabled" data-disable-coupon type="button" :disabled="actionPending" @click="changeEnabled(coupon, false)">停用</button><template v-else><button data-enable-coupon type="button" :disabled="actionPending" @click="changeEnabled(coupon, true)">启用</button><RouterLink data-edit-coupon :to="`/admin/coupons/${coupon.id}/edit`">编辑</RouterLink></template></div></td></tr></tbody></table></div>
    <EmptyState v-else title="还没有优惠券。" description="优惠券只能选择已发布课程作为适用范围。" action-label="创建第一张优惠券" to="/admin/coupons/create" />
    <ConfirmActionDialog ref="confirmation" />
  </section>
</template>

<style scoped lang="scss">
.admin-page-heading{display:flex;gap:24px;align-items:center;justify-content:space-between;margin-bottom:24px}.admin-page-heading p{margin:0 0 6px;color:var(--zx-blue-600);font-size:12px;font-weight:800}.admin-page-heading h1{margin:0;color:var(--zx-navy-900);font-size:28px}.admin-page-heading span{display:block;margin-top:7px;color:var(--zx-ink-600)}.admin-page-heading>a{padding:11px 18px;border-radius:9px;color:#fff;background:var(--zx-blue-600);font-weight:700}.admin-table-wrap{overflow-x:auto;border:1px solid var(--zx-border);border-radius:var(--zx-radius-md);background:#fff}table{width:100%;min-width:980px;border-collapse:collapse}th,td{padding:15px 18px;border-bottom:1px solid var(--zx-border);text-align:left}th{color:var(--zx-ink-600);background:#f7f9fc;font-size:12px}td{font-size:13px}td strong,td small{display:block}td small{margin-top:4px;color:var(--zx-ink-600)}.course-names{max-width:260px;line-height:1.6}.row-actions{display:flex;gap:8px;align-items:center}.row-actions button,.row-actions a{padding:6px 10px;border:1px solid #c9d5e4;border-radius:7px;color:var(--zx-blue-600);background:#fff;font-size:12px;font-weight:700}.row-actions button:disabled{opacity:.55}.admin-error{padding:12px 15px;border-radius:8px;color:var(--zx-danger);background:#fff1f1}.admin-state{padding:40px;border:1px dashed var(--zx-border);border-radius:var(--zx-radius-md);text-align:center;background:#fff}.admin-state a{color:var(--zx-blue-600);font-weight:700}
</style>
