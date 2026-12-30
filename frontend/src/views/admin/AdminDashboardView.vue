<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import EmptyState from '@/components/admin/EmptyState.vue'
import { getAdminDashboardSummary, getAdminDashboardTrends, type AdminDashboardTrendDay } from '@/api/admin'

interface SummaryItem {
  domain: string
  label: string
  count: string
  mark: string
}

const loading = ref(true)
const errorMessage = ref('')
const summaries = ref<SummaryItem[]>([])
const trends = ref<AdminDashboardTrendDay[]>([])
const hoveredUser = ref<number | null>(null)
const hoveredOrders = ref<number | null>(null)
const userTooltipTop = ref(0)
const orderTooltipTop = ref(0)
const maxUsers = computed(() => Math.max(1, ...trends.value.map((day) => day.userCount)))
const maxOrders = computed(() => Math.max(1, ...trends.value.map((day) => day.orderCount)))
const maxAmount = computed(() => Math.max(1, ...trends.value.map((day) => day.orderAmountCents)))
const linePoints = computed(() => trends.value.map((day, index) =>
  `${32 + index * 66.86},${204 - (day.userCount / maxUsers.value) * 178}`).join(' '))
const shortDate = (date: string) => date.slice(5).replace('-', '/')
const yuan = (cents: number) => (cents / 100).toFixed(2)
const tooltipTop = (event: MouseEvent) => {
  const chart = (event.currentTarget as Element).closest('.chart-inner')
  if (!chart) return 0
  const bounds = chart.getBoundingClientRect()
  return Math.max(36, Math.min(bounds.height || 215, event.clientY - bounds.top))
}

const load = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const [counts, dailyTrends] = await Promise.all([getAdminDashboardSummary(), getAdminDashboardTrends()])
    trends.value = dailyTrends

    summaries.value = [
      { domain: 'today-orders', label: '今日订单数量', count: String(counts.todayOrderCount), mark: '单' },
      { domain: 'today-amount', label: '今日订单金额', count: `¥${yuan(counts.todayOrderAmountCents)}`, mark: '元' },
      { domain: 'today-refunds', label: '今日退款订单数量', count: String(counts.todayRefundedOrderCount), mark: '单' },
      { domain: 'courses', label: '已发布课程', count: String(counts.publishedCourses), mark: '课' },
      { domain: 'group-buys', label: '进行中拼团', count: String(counts.activeGroupBuys), mark: '团' },
      { domain: 'seckills', label: '进行中秒杀', count: String(counts.activeSeckills), mark: '秒' },
      { domain: 'coupons', label: '已启用优惠券', count: String(counts.enabledCoupons), mark: '券' },
      { domain: 'users', label: '用户', count: String(counts.users), mark: '人' },
    ]
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '工作台数据读取失败'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <section class="admin-dashboard">
    <header class="dashboard-heading">
      <div>
        <p>ZHIXU OPERATIONS</p>
        <h1>工作台</h1>
      </div>
      <span>从课程到社区，集中查看一期业务状态。</span>
    </header>

    <p v-if="loading" class="dashboard-state" role="status">正在汇总业务数据…</p>
    <EmptyState
      v-else-if="errorMessage"
      title="暂时无法读取工作台"
      :description="errorMessage"
    />
    <div v-else>
      <div class="summary-grid">
        <article
          v-for="item in summaries"
          :key="item.domain"
          class="summary-card"
          :data-summary-domain="item.domain"
        >
          <span class="summary-card__mark" aria-hidden="true">{{ item.mark }}</span>
          <div>
            <p>{{ item.label }}</p>
            <strong data-summary-count>{{ item.count }}</strong>
          </div>
        </article>
      </div>

      <div class="dashboard-charts">
        <article class="chart-card" data-chart="orders">
          <div class="chart-heading">
            <div><p>订单统计</p><h2>近 15 日订单数量与金额（不含今日）</h2></div>
            <span>按支付日统计，退款不改变历史数据</span>
          </div>
          <div class="chart-legend"><span><i class="legend-orders"></i>订单数量（单，最高 {{ maxOrders }}）</span><span><i class="legend-amount"></i>实付金额（元，最高 {{ yuan(maxAmount) }}）</span></div>
          <div v-if="trends.length" class="chart-scroll">
            <div class="chart-inner order-chart">
              <div v-for="(day, index) in trends" :key="day.date" class="bar-day" tabindex="0" @mouseenter="hoveredOrders = index; orderTooltipTop = 100" @mousemove="orderTooltipTop = tooltipTop($event)" @mouseleave="hoveredOrders = null" @focus="hoveredOrders = index; orderTooltipTop = 100" @blur="hoveredOrders = null">
                <div class="bar-pair">
                  <span class="bar bar--orders" :style="{ height: `${day.orderCount / maxOrders * 100}%` }"></span>
                  <span class="bar bar--amount" :style="{ height: `${day.orderAmountCents / maxAmount * 100}%` }"></span>
                </div>
                <small>{{ shortDate(day.date) }}</small>
              </div>
              <div v-if="hoveredOrders !== null" class="chart-tooltip" :style="{ left: `${Math.min(85, Math.max(15, 3.33 + hoveredOrders * 6.667))}%`, top: `${orderTooltipTop}px` }">{{ trends[hoveredOrders]?.date }}：{{ trends[hoveredOrders]?.orderCount }} 单 · ¥{{ yuan(trends[hoveredOrders]?.orderAmountCents ?? 0) }}</div>
            </div>
          </div>
          <p v-else class="chart-empty">暂无趋势数据</p>
        </article>

        <article class="chart-card" data-chart="users">
          <div class="chart-heading">
            <div><p>用户统计</p><h2>近 15 日每日新增用户数量（不含今日）</h2></div>
            <span>每日新增普通用户数</span>
          </div>
          <div v-if="trends.length" class="chart-scroll">
            <div class="chart-inner">
              <svg class="user-chart" viewBox="0 0 1000 220" preserveAspectRatio="none" role="img" aria-label="近 15 日每日新增普通用户数折线图">
                <line v-for="y in [26, 115, 204]" :key="y" x1="32" :y1="y" x2="968" :y2="y" class="chart-gridline" />
                <polyline :points="linePoints" fill="none" stroke="#2878ff" stroke-width="3" vector-effect="non-scaling-stroke" />
                <g v-for="(day, index) in trends" :key="day.date" tabindex="0" :aria-label="`${day.date}：新增 ${day.userCount} 人`" @mouseenter="hoveredUser = index; userTooltipTop = 204 - day.userCount / maxUsers * 178" @mousemove="userTooltipTop = tooltipTop($event)" @mouseleave="hoveredUser = null" @focus="hoveredUser = index; userTooltipTop = 204 - day.userCount / maxUsers * 178" @blur="hoveredUser = null">
                  <rect :x="index * 66.86" y="0" width="66.86" height="220" fill="transparent" />
                  <circle :cx="32 + index * 66.86" :cy="204 - day.userCount / maxUsers * 178" r="4" fill="#2878ff" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke" />
                  <circle :cx="32 + index * 66.86" :cy="204 - day.userCount / maxUsers * 178" r="16" fill="transparent" />
                </g>
              </svg>
              <div v-if="hoveredUser !== null" class="chart-tooltip" :style="{ left: `${Math.min(85, Math.max(15, 3.2 + hoveredUser * 6.686))}%`, top: `${userTooltipTop}px` }">{{ trends[hoveredUser]?.date }}：新增 {{ trends[hoveredUser]?.userCount }} 人</div>
              <div class="chart-dates"><span v-for="day in trends" :key="day.date">{{ shortDate(day.date) }}</span></div>
            </div>
          </div>
          <p v-else class="chart-empty">暂无趋势数据</p>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.dashboard-heading { display: flex; align-items: end; justify-content: space-between; margin-bottom: 26px; }
.dashboard-heading p { margin: 0; color: #2878ff; font-size: 11px; font-weight: 900; letter-spacing: .14em; }
.dashboard-heading h1 { margin: 6px 0 0; color: #142844; font-size: 30px; }
.dashboard-heading > span { max-width: 460px; color: #718097; font-size: 13px; }
.summary-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.summary-card { position: relative; display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 10px; min-height: 140px; padding: 16px; overflow: hidden; border: 1px solid #e0e7f0; border-radius: 16px; background: #fff; }
.summary-card::after { position: absolute; right: -24px; bottom: -42px; width: 110px; height: 110px; border: 18px solid #f0f5fb; border-radius: 50%; content: ''; }
.summary-card__mark { display: grid; width: 36px; height: 36px; place-items: center; border-radius: 11px; color: #164f9a; background: #e8f1ff; font-family: 'Songti SC', serif; font-size: 16px; font-weight: 800; }
.summary-card p { margin: 2px 0 0; color: #52637a; font-size: 13px; font-weight: 800; }
.summary-card strong { display: block; margin-top: 8px; color: #142844; font-size: clamp(20px, 2.2vw, 34px); line-height: 1.1; overflow-wrap: anywhere; }
.summary-card > div { position: relative; z-index: 1; min-width: 0; }
.dashboard-state { padding: 40px; color: #718097; text-align: center; }
.dashboard-charts { display: grid; gap: 16px; margin-top: 20px; }
.chart-card { min-width: 0; padding: 24px 26px 22px; border: 1px solid #e0e7f0; border-radius: 16px; background: #fff; }
.chart-heading { display: flex; align-items: end; justify-content: space-between; gap: 16px; }
.chart-heading p { margin: 0 0 5px; color: #2878ff; font-size: 12px; font-weight: 800; }
.chart-heading h2 { margin: 0; color: #142844; font-size: 19px; }
.chart-heading > span { color: #8190a4; font-size: 12px; }
.chart-scroll { margin-top: 20px; }
.chart-inner { position: relative; min-width: 0; }
.chart-tooltip { position: absolute; z-index: 2; width: max-content; max-width: 190px; padding: 7px 10px; border-radius: 7px; color: #fff; background: #142844; box-shadow: 0 5px 15px rgba(20, 40, 68, .2); font-size: 12px; pointer-events: none; transform: translate(-50%, -100%); }
.user-chart { display: block; width: 100%; height: 220px; overflow: visible; }
.user-chart g:focus { outline: none; }
.user-chart g:focus-visible circle:last-child { stroke: #164f9a; stroke-width: 2; }
.chart-gridline { stroke: #e9eef5; stroke-width: 1; vector-effect: non-scaling-stroke; }
.chart-dates { display: grid; grid-template-columns: repeat(15, 1fr); margin: 5px 0 0; color: #8190a4; font-size: 11px; text-align: center; }
.chart-legend { display: flex; gap: 20px; margin-top: 16px; color: #52637a; font-size: 12px; }
.chart-legend span { display: inline-flex; align-items: center; gap: 6px; }
.chart-legend i { width: 9px; height: 9px; border-radius: 2px; }
.legend-orders { background: #2878ff; }
.legend-amount { background: #e7a848; }
.order-chart { display: grid; grid-template-columns: repeat(15, minmax(0, 1fr)); height: 245px; }
.bar-day { display: flex; flex-direction: column; align-items: center; min-width: 0; }
.bar-pair { display: flex; align-items: end; justify-content: center; gap: 4px; width: 100%; height: 215px; border-bottom: 1px solid #e9eef5; background: repeating-linear-gradient(to top, transparent 0, transparent 70px, #e9eef5 71px); }
.bar { width: min(15px, 30%); border-radius: 3px 3px 0 0; }
.bar--orders { background: #2878ff; }
.bar--amount { background: #e7a848; }
.bar-day small { margin-top: 7px; color: #8190a4; font-size: 11px; white-space: nowrap; }
.chart-empty { padding: 75px 0; color: #8190a4; text-align: center; }
@media (max-width: 640px) { .chart-card { padding: 20px 16px; } .chart-heading { align-items: start; flex-direction: column; } }
</style>
