<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { listApiOrders } from '@/services/orderService'
import { useAuthStore } from '@/stores/authStore'
import type { Order } from '@/types/commerce'

const authStore = useAuthStore()
const orders = ref<Order[]>([])
const loading = ref(true)
const errorMessage = ref('')
const statusLabels = { paid: '支付成功', 'pending-payment': '待支付', 'pending-group': '待成团', refunded: '退款成功（模拟）', cancelled: '已取消' } as const

onMounted(async () => {
  try {
    if (authStore.session?.role === 'user') orders.value = await listApiOrders(authStore.session.userId)
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '订单暂时无法读取' }
  finally { loading.value = false }
})
</script>

<template>
  <section class="center-page">
    <header><p>购买记录</p><h1>我的订单</h1><span>查看课程报名、优惠和实付明细。</span></header>
    <div v-if="loading" class="empty-state" role="status">正在读取订单…</div>
    <div v-else-if="errorMessage" class="empty-state" role="alert">{{ errorMessage }}</div>
    <div v-else-if="orders.length" class="record-list">
      <article v-for="order in orders" :key="order.id">
        <div><small>{{ order.id }}</small><h2>课程订单</h2><span>{{ order.createdAt }}</span></div>
        <dl><div><dt>原价</dt><dd>¥{{ (order.originalPrice / 100).toFixed(2) }}</dd></div><div><dt>优惠</dt><dd>¥{{ (order.discount / 100).toFixed(2) }}</dd></div><div><dt>实付</dt><dd>¥{{ (order.paidAmount / 100).toFixed(2) }}</dd></div></dl>
        <strong>{{ statusLabels[order.status] }}</strong>
      </article>
    </div>
    <div v-else class="empty-state"><p>还没有购买记录。</p><RouterLink to="/courses">去选择课程</RouterLink></div>
  </section>
</template>

<style scoped lang="scss">
.center-page header { margin-bottom: 24px; }.center-page header p { margin: 0 0 6px; color: var(--zx-blue-600); font-size: 12px; font-weight: 800; }.center-page h1 { margin: 0; color: var(--zx-navy-900); }.center-page header span { display: block; margin-top: 7px; color: var(--zx-ink-600); }.record-list { display: grid; gap: 12px; }.record-list article { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 24px; align-items: center; padding: 20px; border: 1px solid var(--zx-border); border-radius: 16px; background: #fff; }.record-list h2 { margin: 4px 0; font-size: 17px; }.record-list small, .record-list span, dt { color: var(--zx-ink-600); }.record-list dl { display: flex; gap: 20px; margin: 0; }.record-list dl div { text-align: right; }.record-list dd { margin: 3px 0 0; font-weight: 700; }.record-list article > strong { color: #14734b; }.empty-state { padding: 42px; border: 1px dashed var(--zx-border); border-radius: 16px; text-align: center; background: #fff; }.empty-state a { color: var(--zx-blue-600); font-weight: 700; }@media(max-width:760px){.record-list article{grid-template-columns:1fr}.record-list dl{justify-content:space-between}.record-list dl div{text-align:left}}
</style>
