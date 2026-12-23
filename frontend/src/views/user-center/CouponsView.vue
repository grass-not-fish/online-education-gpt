<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { listApiUserCoupons } from '@/services/couponService'
import type { CouponDetailDto } from '@/api/coupons'
import { useAuthStore } from '@/stores/authStore'

const authStore = useAuthStore()
const coupons = ref<CouponDetailDto[]>([])
const loading = ref(true)
const errorMessage = ref('')
const statusLabel = (item: CouponDetailDto) => {
  if (item.coupon.status === 'invalidated') return '已失效'
  if (item.coupon.status === 'used') return '已使用'
  if (item.coupon.status === 'expired') return '已过期'
  return '未使用'
}
const hasCoupons = computed(() => coupons.value.length > 0)

onMounted(async () => {
  try {
    if (authStore.session?.role === 'user') coupons.value = await listApiUserCoupons()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '优惠券读取失败'
  } finally { loading.value = false }
})
</script>

<template>
  <section class="center-page">
    <header><p>优惠权益</p><h1>我的优惠券</h1><span>每笔订单最多使用一张适用优惠券。</span></header>
    <div v-if="loading" class="empty-state" role="status">正在读取优惠券…</div>
    <div v-else-if="errorMessage" class="empty-state" role="alert">{{ errorMessage }}</div>
    <div v-else-if="hasCoupons" class="coupon-grid">
      <article v-for="item in coupons" :key="item.coupon.id">
        <div class="amount"><span>¥</span><strong>{{ (item.template.amount / 100).toFixed(2) }}</strong></div>
        <div><h2>{{ item.template.name }}</h2><p>{{ item.template.startAt.slice(0, 10) }} 至 {{ item.template.endAt.slice(0, 10) }}</p><span>{{ statusLabel(item) }}</span></div>
        <RouterLink v-if="statusLabel(item) === '未使用'" :to="item.template.courseIds.length === 1 ? `/courses/${item.template.courseIds[0]}` : '/courses'">去使用</RouterLink>
      </article>
    </div>
    <div v-else class="empty-state">暂无优惠券，可前往课程详情领取。</div>
  </section>
</template>

<style scoped lang="scss">
.center-page header{margin-bottom:24px}.center-page header p{margin:0 0 6px;color:var(--zx-blue-600);font-size:12px;font-weight:800}.center-page h1{margin:0;color:var(--zx-navy-900)}.center-page header>span{display:block;margin-top:7px;color:var(--zx-ink-600)}.coupon-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.coupon-grid article{display:grid;grid-template-columns:auto 1fr;gap:18px;position:relative;padding:22px;border:1px solid var(--zx-border);border-radius:16px;background:#fff}.amount{color:var(--zx-blue-600)}.amount strong{font-size:27px}.coupon-grid h2{margin:0;font-size:17px}.coupon-grid p{margin:7px 0;color:var(--zx-ink-600);font-size:12px}.coupon-grid article a{grid-column:1/-1;color:var(--zx-blue-600);font-weight:700}.empty-state{padding:42px;border:1px dashed var(--zx-border);border-radius:16px;text-align:center;background:#fff}@media(max-width:900px){.coupon-grid{grid-template-columns:1fr}}
</style>
