<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import { getApiOrder } from '@/services/orderService'
import { useAuthStore } from '@/stores/authStore'
import type { Order } from '@/types/commerce'

const route = useRoute()
const authStore = useAuthStore()
const order = ref<Order | null>(null)
const loading = ref(true)
const errorMessage = ref('')

onMounted(async () => {
  const orderId = typeof route.query.orderId === 'string' ? route.query.orderId : ''
  const userId = authStore.session?.role === 'user' ? authStore.session.userId : null
  try { order.value = orderId && userId ? await getApiOrder(userId, orderId) : null }
  catch (error) { errorMessage.value = error instanceof Error ? error.message : '订单结果暂时无法读取' }
  finally { loading.value = false }
})
</script>

<template>
  <main class="success-page user-page-shell">
    <p v-if="loading" role="status">正在读取报名结果…</p>
    <p v-else-if="errorMessage" role="alert">{{ errorMessage }}</p>
    <section v-else-if="order" class="success-card">
      <span class="success-mark" aria-hidden="true">✓</span>
      <p>报名结果</p>
      <h1>{{ order.status === 'pending-group' ? '等待拼团成功' : order.status === 'paid' ? '报名成功' : order.status === 'refunded' ? '拼团失败，退款成功（模拟）' : '订单尚未完成' }}</h1>
      <span v-if="order.purchaseKind === 'group-buy' && order.status === 'pending-group'">团组状态：待成团</span>
      <span>订单 {{ order.id }}</span>
      <strong>实付 ¥{{ (order.paidAmount / 100).toFixed(2) }}</strong>
      <div class="success-actions">
        <RouterLink v-if="order.status === 'paid'" :to="`/courses/${order.courseId}/learn`">开始学习</RouterLink>
        <RouterLink class="secondary" to="/user/orders">查看购买记录</RouterLink>
      </div>
    </section>
    <section v-else class="success-card"><h1>未找到订单</h1><RouterLink to="/courses">返回课程列表</RouterLink></section>
  </main>
</template>

<style scoped lang="scss">
.success-page { padding-block: 72px; }
.success-card { max-width: 620px; margin: 0 auto; padding: 48px; border: 1px solid var(--zx-border); border-radius: 24px; text-align: center; background: #fff; box-shadow: 0 24px 70px rgba(15, 39, 73, .09); }
.success-mark { display: grid; width: 62px; height: 62px; margin: 0 auto 18px; place-items: center; border-radius: 50%; color: #fff; background: #1b9b67; font-size: 28px; }
.success-card p { margin: 0; color: var(--zx-blue-600); font-size: 12px; font-weight: 800; }
.success-card h1 { margin: 8px 0; color: var(--zx-navy-900); font-family: var(--zx-font-display); }
.success-card > span:not(.success-mark) { display: block; color: var(--zx-ink-600); }
.success-card > strong { display: block; margin-top: 22px; color: var(--zx-navy-900); font-size: 24px; }
.success-actions { display: flex; gap: 10px; justify-content: center; margin-top: 28px; }
.success-actions a { padding: 11px 18px; border-radius: 9px; color: #fff; background: var(--zx-blue-600); font-weight: 700; }
.success-actions .secondary { color: var(--zx-blue-600); background: #edf4ff; }
</style>
