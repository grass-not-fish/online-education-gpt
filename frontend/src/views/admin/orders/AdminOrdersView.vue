<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import StatusTag from '@/components/admin/StatusTag.vue'
import {
  getAdminOrder,
  listAdminOrders,
  type AdminOrder,
  type AdminOrderDetail,
  type AdminOrderFilters,
  type AdminOrderStatus,
} from '@/services/adminOrderService'
import { formatShanghaiTime } from '@/utils/time'

const statusLabels: Record<AdminOrderStatus, string> = {
  pending_payment: '待支付',
  pending_group: '待成团',
  paid: '已支付',
  cancelled: '已取消',
  refunded: '已退款',
}
const purchaseLabels = { regular: '普通购买', group_buy: '拼团', seckill: '秒杀' } as const
const statusTone = (status: AdminOrderStatus) =>
  status === 'paid' ? 'success' as const
    : status === 'pending_payment' || status === 'pending_group' ? 'warning' as const
      : 'neutral' as const
const money = (cents: number) => `¥${(cents / 100).toFixed(2)}`
const time = (value: string | null) => value ? formatShanghaiTime(value) : '—'

const filters = reactive<AdminOrderFilters>({
  courseName: '', username: '', status: '', timeRange: '', page: 1,
})
const orders = ref<AdminOrder[]>([])
const total = ref(0)
const pageSize = ref(20)
const loading = ref(false)
const errorMessage = ref('')
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))
let listRequest = 0

const load = async () => {
  const request = ++listRequest
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await listAdminOrders({ ...filters })
    if (request !== listRequest) return
    orders.value = result.items
    total.value = result.total
    pageSize.value = result.pageSize
  } catch (error) {
    if (request !== listRequest) return
    errorMessage.value = error instanceof Error ? error.message : '订单读取失败'
  } finally {
    if (request === listRequest) loading.value = false
  }
}

const applyFilters = () => {
  filters.page = 1
  void load()
}
const resetFilters = () => {
  Object.assign(filters, { courseName: '', username: '', status: '', timeRange: '', page: 1 })
  void load()
}
const changePage = (page: number) => {
  if (page < 1 || page > totalPages.value || loading.value) return
  filters.page = page
  void load()
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detail = ref<AdminOrderDetail | null>(null)
let detailRequest = 0
const openDetail = async (id: string) => {
  const request = ++detailRequest
  detailVisible.value = true
  detailLoading.value = true
  detailError.value = ''
  detail.value = null
  try {
    const result = await getAdminOrder(id)
    if (request === detailRequest) detail.value = result
  } catch (error) {
    if (request === detailRequest) detailError.value = error instanceof Error ? error.message : '订单详情读取失败'
  } finally {
    if (request === detailRequest) detailLoading.value = false
  }
}
const closeDetail = () => { detailRequest += 1; detailVisible.value = false }

onMounted(() => { void load() })
</script>

<template>
  <section class="admin-orders">
    <header class="page-heading">
      <small>ORDER MANAGEMENT</small>
      <h1>订单管理</h1>
      <p>按课程、用户、订单状态与下单时间查询订单。</p>
    </header>

    <form class="filters" @submit.prevent="applyFilters">
      <input v-model="filters.courseName" name="courseName" aria-label="课程名称" placeholder="搜索课程名称" autocomplete="off" />
      <input v-model="filters.username" name="username" aria-label="用户" placeholder="搜索昵称或邮箱" autocomplete="off" />
      <select v-model="filters.status" name="status" aria-label="订单状态" @change="applyFilters">
          <option value="">全部状态</option>
          <option value="pending_payment">待支付</option>
          <option value="pending_group">待成团</option>
          <option value="paid">已支付</option>
          <option value="cancelled">已取消</option>
          <option value="refunded">已退款</option>
      </select>
      <select v-model="filters.timeRange" name="timeRange" aria-label="订单时间" @change="applyFilters">
          <option value="">全部时间</option>
          <option value="week">近一周</option>
          <option value="fifteen_days">近15天</option>
          <option value="month">近一个月</option>
          <option value="older">一个月以上</option>
      </select>
      <div class="filter-actions">
        <button type="submit">查询</button>
        <button type="button" class="reset-button" @click="resetFilters">重置</button>
      </div>
    </form>

    <p v-if="loading" class="table-state" role="status">正在读取订单…</p>
    <div v-else-if="errorMessage" class="table-state is-error" role="alert">
      <p>{{ errorMessage }}</p><button type="button" @click="load">重试</button>
    </div>
    <div v-else-if="!orders.length" class="table-state">没有符合条件的订单。</div>
    <template v-else>
      <div class="table-wrap">
        <table>
          <thead><tr><th>订单号</th><th>课程</th><th>用户</th><th>购买方式</th><th>实付金额</th><th>状态</th><th>下单时间</th></tr></thead>
          <tbody>
            <tr v-for="order in orders" :key="order.id">
              <td><button type="button" class="order-number" @click="openDetail(order.id)">{{ order.orderNo }}</button></td>
              <td>{{ order.course.title }}</td>
              <td><strong>{{ order.user.nickname }}</strong><small>{{ order.user.email }}</small></td>
              <td>{{ purchaseLabels[order.purchaseKind] }}</td>
              <td>{{ money(order.payableAmount) }}</td>
              <td><StatusTag :label="statusLabels[order.status]" :tone="statusTone(order.status)" /></td>
              <td>{{ time(order.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav class="pagination" aria-label="订单分页">
        <span>共 {{ total }} 条 · 第 {{ filters.page }} / {{ totalPages }} 页</span>
        <button type="button" :disabled="filters.page <= 1 || loading" @click="changePage(filters.page - 1)">上一页</button>
        <button type="button" :disabled="filters.page >= totalPages || loading" @click="changePage(filters.page + 1)">下一页</button>
      </nav>
    </template>

    <ElDialog v-model="detailVisible" title="订单详情" width="min(760px, calc(100vw - 24px))" append-to-body @close="closeDetail">
      <p v-if="detailLoading" role="status">正在读取订单详情…</p>
      <p v-else-if="detailError" role="alert" class="detail-error">{{ detailError }}</p>
      <div v-else-if="detail" class="order-detail">
        <div class="detail-heading"><strong>{{ detail.orderNo }}</strong><StatusTag :label="statusLabels[detail.status]" :tone="statusTone(detail.status)" /></div>
        <dl class="detail-grid">
          <div><dt>课程名称</dt><dd>{{ detail.course.title }}</dd></div>
          <div><dt>用户</dt><dd>{{ detail.user.nickname }}（{{ detail.user.email }}）</dd></div>
          <div><dt>购买方式</dt><dd>{{ purchaseLabels[detail.purchaseKind] }}</dd></div>
          <div><dt>活动名称</dt><dd>{{ detail.promotion?.title ?? '—' }}</dd></div>
          <div><dt>优惠券</dt><dd>{{ detail.coupon?.template.name ?? '—' }}</dd></div>
          <div><dt>下单时间</dt><dd>{{ time(detail.createdAt) }}</dd></div>
          <div><dt>支付时间</dt><dd>{{ time(detail.paidAt) }}</dd></div>
          <div><dt>退款时间</dt><dd>{{ time(detail.refundedAt) }}</dd></div>
          <div><dt>支付期限</dt><dd>{{ time(detail.expiresAt) }}</dd></div>
          <div><dt>拼团编号</dt><dd>{{ detail.groupId ?? '—' }}</dd></div>
        </dl>
        <dl class="amount-grid">
          <div><dt>原价</dt><dd>{{ money(detail.originalPrice) }}</dd></div>
          <div><dt>当前价</dt><dd>{{ money(detail.currentPrice) }}</dd></div>
          <div><dt>优惠金额</dt><dd>{{ money(detail.discountAmount) }}</dd></div>
          <div><dt>实付金额</dt><dd>{{ money(detail.payableAmount) }}</dd></div>
        </dl>
        <p class="detail-id">订单 ID：{{ detail.id }}</p>
        <p class="detail-id">报价 ID：{{ detail.quoteId }}</p>
        <section v-if="detail.events.length" class="events">
          <h2>状态记录</h2>
          <ol><li v-for="event in detail.events" :key="event.id">{{ time(event.createdAt) }} · {{ statusLabels[event.toStatus] }}</li></ol>
        </section>
      </div>
    </ElDialog>
  </section>
</template>

<style scoped lang="scss">
.page-heading { margin-bottom: 22px; }
.page-heading small { color: var(--zx-blue-600); font-weight: 800; letter-spacing: .12em; }
.page-heading h1 { margin: 6px 0; color: var(--zx-navy-900); font-size: 28px; }
.page-heading p { margin: 0; color: var(--zx-ink-600); }
.filters { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)) auto; gap: 12px; align-items: end; margin-bottom: 20px; padding: 18px; border: 1px solid var(--zx-border); border-radius: 14px; background: #fff; }
.filters input, .filters select { width: 100%; min-height: 40px; padding: 8px 10px; border: 1px solid #cbd6e3; border-radius: 8px; background: #fff; font: inherit; font-weight: 400; }
.filters input:focus-visible, .filters select:focus-visible, .filters button:focus-visible, .pagination button:focus-visible, .order-number:focus-visible { outline: 3px solid rgba(40,120,255,.25); outline-offset: 2px; }
.filter-actions { display: flex; gap: 8px; }
.filters button { min-height: 40px; padding: 0 18px; border: 0; border-radius: 8px; color: #fff; background: var(--zx-blue-600); font-weight: 700; white-space: nowrap; cursor: pointer; }
.filters .reset-button { border: 1px solid #cbd6e3; color: var(--zx-navy-900); background: #fff; }
.table-wrap { overflow-x: auto; border: 1px solid var(--zx-border); border-radius: 14px; background: #fff; }
table { width: 100%; min-width: 1020px; border-collapse: collapse; }
th, td { padding: 15px 16px; border-bottom: 1px solid var(--zx-border); text-align: left; font-size: 13px; }
th { color: var(--zx-ink-600); background: #f7f9fc; font-size: 12px; }
td { color: var(--zx-navy-900); }
td strong, td small { display: block; }
td small { margin-top: 4px; color: var(--zx-ink-600); }
.order-number { padding: 0; border: 0; color: var(--zx-blue-600); background: transparent; font: inherit; font-weight: 700; text-align: left; cursor: pointer; }
.order-number:hover { text-decoration: underline; }
.table-state { padding: 38px; border: 1px dashed var(--zx-border); border-radius: 14px; color: var(--zx-ink-600); text-align: center; background: #fff; }
.table-state.is-error, .detail-error { color: var(--zx-danger); }
.table-state button { margin-top: 10px; padding: 7px 12px; border: 1px solid currentColor; border-radius: 7px; color: inherit; background: #fff; cursor: pointer; }
.pagination { display: flex; gap: 10px; align-items: center; justify-content: flex-end; margin-top: 16px; color: var(--zx-ink-600); font-size: 13px; }
.pagination span { margin-right: 10px; }
.pagination button { padding: 7px 11px; border: 1px solid #cbd6e3; border-radius: 7px; color: var(--zx-blue-600); background: #fff; cursor: pointer; }
.pagination button:disabled { opacity: .45; cursor: not-allowed; }
.detail-heading { display: flex; gap: 12px; align-items: center; margin-bottom: 18px; font-size: 16px; }
.detail-grid, .amount-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; }
.detail-grid div, .amount-grid div { min-width: 0; padding: 12px 14px; border-radius: 9px; background: #f5f8fc; }
.detail-grid dt, .amount-grid dt { color: var(--zx-ink-600); font-size: 12px; }
.detail-grid dd, .amount-grid dd { margin: 5px 0 0; overflow-wrap: anywhere; font-weight: 700; }
.amount-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: 18px; }
.detail-id { margin: 14px 0 0; color: var(--zx-ink-600); font-size: 12px; overflow-wrap: anywhere; }
.events { margin-top: 20px; }
.events h2 { font-size: 15px; }
.events ol { display: grid; gap: 8px; padding-left: 22px; color: var(--zx-ink-600); }
@media (max-width: 1100px) { .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .filters, .detail-grid, .amount-grid { grid-template-columns: 1fr; } .pagination { flex-wrap: wrap; justify-content: start; } }
</style>
