<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useAuthStore } from '@/stores/authStore'
import { useCheckoutStore } from '@/stores/checkoutStore'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const checkoutStore = useCheckoutStore()
const userId = computed(() =>
  authStore.session?.role === 'user' ? authStore.session.userId : null,
)
const formatAmount = (amount: number): string => `¥${(amount / 100).toFixed(2)}`

const loadCheckout = async () => {
  if (!userId.value) {
    await router.replace({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  const requestedKind = String(route.query.purchaseKind ?? 'regular')
  const purchaseKind = ['group-buy', 'seckill'].includes(requestedKind)
    ? (requestedKind as 'group-buy' | 'seckill')
    : 'regular'
  await checkoutStore.load(userId.value, String(route.params.courseId), {
    purchaseKind,
    promotionId: typeof route.query.promotionId === 'string' ? route.query.promotionId : null,
    groupId: typeof route.query.groupId === 'string' ? route.query.groupId : null,
  })
}

onMounted(loadCheckout)
watch(() => route.params.courseId, loadCheckout)

const updateCoupon = async (event: Event) => {
  if (!userId.value) return
  const value = (event.target as HTMLSelectElement).value
  await checkoutStore.selectCoupon(userId.value, value || null)
}

const submitOrder = async () => {
  if (!userId.value || checkoutStore.submitting) return
  try {
    const order = await checkoutStore.submit(userId.value)
    await router.push({ path: '/payment/success', query: { orderId: order.id,
      ...(checkoutStore.groupStatus ? { groupStatus: checkoutStore.groupStatus } : {}) } })
  } catch {
    // Store 保留面向用户的错误信息。
  }
}
</script>

<template>
  <main class="checkout-page user-page-shell">
    <p v-if="checkoutStore.loading" class="checkout-state" role="status">正在准备订单…</p>
    <div v-else-if="checkoutStore.errorMessage && !checkoutStore.quote" class="checkout-state checkout-state--error" role="alert">
      <p>{{ checkoutStore.errorMessage }}</p>
      <button v-if="userId" type="button" @click="checkoutStore.refreshQuote(userId)">重新报价</button>
    </div>
    <template v-else-if="checkoutStore.course && checkoutStore.quote">
      <header class="checkout-heading">
        <p>课程报名</p>
        <h1>确认订单</h1>
        <span>核对服务端报价与优惠信息后完成模拟支付。</span>
      </header>

      <div class="checkout-grid">
        <section class="course-summary">
          <div class="course-cover" aria-hidden="true">序</div>
          <div>
            <small>报名课程</small>
            <h2>{{ checkoutStore.course.title }}</h2>
            <p>{{ checkoutStore.course.instructor }} · {{ checkoutStore.course.chapters.length }} 个章节</p>
          </div>
        </section>

        <aside class="order-summary">
          <h2>费用明细</h2>
          <dl>
            <div><dt>课程原价</dt><dd>{{ formatAmount(checkoutStore.quote.originalPrice) }}</dd></div>
            <div><dt>{{ checkoutStore.purchaseKind === 'group-buy' ? '拼团价' : checkoutStore.purchaseKind === 'seckill' ? '秒杀价' : '当前价格' }}</dt><dd>{{ formatAmount(checkoutStore.quote.currentPrice) }}</dd></div>
          </dl>

          <label for="checkout-coupon">优惠券</label>
          <select
            id="checkout-coupon"
            data-coupon-select
            :value="checkoutStore.selectedCouponId ?? ''"
            :disabled="checkoutStore.submitting || !checkoutStore.coupons.length"
            @change="updateCoupon"
          >
            <option value="">不使用优惠券</option>
            <option v-for="coupon in checkoutStore.coupons" :key="coupon.id" :value="coupon.id">
              可用优惠券
            </option>
          </select>
          <p v-if="!checkoutStore.coupons.length" class="empty-coupon">暂无可用优惠券</p>

          <dl class="total-lines">
            <div><dt>优惠金额</dt><dd>-{{ formatAmount(checkoutStore.quote.discount) }}</dd></div>
            <div class="paid-line"><dt>实付金额</dt><dd data-paid-amount>{{ formatAmount(checkoutStore.quote.paidAmount) }}</dd></div>
          </dl>

          <p v-if="checkoutStore.errorMessage" class="submit-error" role="alert">{{ checkoutStore.errorMessage }}</p>
          <button
            type="button"
            data-submit-order
            :disabled="checkoutStore.submitting"
            @click="submitOrder"
          >
            {{ checkoutStore.submitting ? '正在提交…' : checkoutStore.quote.paidAmount === 0 ? '确认报名' : '确认支付' }}
          </button>
          <small>本页面仅模拟支付，不会产生真实扣款。</small>
        </aside>
      </div>
    </template>
  </main>
</template>

<style scoped lang="scss">
.checkout-page { padding-block: 52px 76px; }
.checkout-heading { margin-bottom: 28px; }
.checkout-heading > p { margin: 0 0 7px; color: var(--zx-blue-600); font-size: 12px; font-weight: 800; }
.checkout-heading h1 { margin: 0; color: var(--zx-navy-900); font-family: var(--zx-font-display); font-size: 36px; }
.checkout-heading span { display: block; margin-top: 8px; color: var(--zx-ink-600); }
.checkout-grid { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 24px; align-items: start; }
.course-summary, .order-summary { border: 1px solid var(--zx-border); border-radius: var(--zx-radius-lg); background: #fff; box-shadow: 0 16px 45px rgba(15, 39, 73, .06); }
.course-summary { display: flex; gap: 22px; align-items: center; padding: 26px; }
.course-cover { display: grid; width: 132px; aspect-ratio: 4 / 3; place-items: center; border-radius: 16px; color: #ffd36c; background: linear-gradient(145deg, #123d70, #0b294f); font-family: var(--zx-font-display); font-size: 40px; }
.course-summary small { color: var(--zx-blue-600); font-weight: 800; }
.course-summary h2 { margin: 8px 0; color: var(--zx-navy-900); }
.course-summary p { margin: 0; color: var(--zx-ink-600); }
.order-summary { padding: 26px; }
.order-summary h2 { margin: 0 0 20px; color: var(--zx-navy-900); }
.order-summary dl { display: grid; gap: 11px; margin: 0; }
.order-summary dl > div { display: flex; justify-content: space-between; }
.order-summary dt { color: var(--zx-ink-600); }
.order-summary dd { margin: 0; color: var(--zx-navy-900); font-weight: 700; }
.order-summary label { display: block; margin: 24px 0 8px; color: var(--zx-navy-900); font-weight: 700; }
.order-summary select { width: 100%; padding: 11px; border: 1px solid var(--zx-border); border-radius: 9px; background: #fff; }
.empty-coupon { margin: 8px 0 0; color: var(--zx-ink-600); font-size: 12px; }
.total-lines { margin-top: 24px !important; padding-top: 20px; border-top: 1px solid var(--zx-border); }
.paid-line { align-items: baseline; padding-top: 9px; }
.paid-line dd { color: var(--zx-blue-600); font-size: 25px; }
.order-summary button { width: 100%; margin-top: 24px; padding: 13px; border: 0; border-radius: 10px; color: #fff; background: var(--zx-blue-600); font-weight: 800; }
.order-summary button:disabled { cursor: not-allowed; opacity: .58; }
.order-summary > small { display: block; margin-top: 10px; color: var(--zx-ink-600); text-align: center; }
.submit-error, .checkout-state--error { color: var(--zx-danger); }
.checkout-state { padding: 40px; border: 1px dashed var(--zx-border); border-radius: 18px; text-align: center; background: #fff; }
@media (max-width: 820px) { .checkout-grid { grid-template-columns: 1fr; } .course-summary { align-items: flex-start; } }
@media (max-width: 520px) { .checkout-page { padding-top: 32px; } .course-summary { display: grid; } .course-cover { width: 100%; } }
</style>
