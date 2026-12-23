<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import EmptyState from '@/components/admin/EmptyState.vue'
import { getAdminDashboardSummary, getAdminDashboardTrends, type AdminDashboardTrendDay } from '@/api/admin'

interface SummaryItem {
  domain: string
  label: string
  count: number
  detail: string
  mark: string
}

const loading = ref(true)
const errorMessage = ref('')
const summaries = ref<SummaryItem[]>([])
const trends = ref<AdminDashboardTrendDay[]>([])
const maxUsers = computed(() => Math.max(1, ...trends.value.map((day) => day.userCount)))
const maxOrders = computed(() => Math.max(1, ...trends.value.map((day) => day.orderCount)))
const maxAmount = computed(() => Math.max(1, ...trends.value.map((day) => day.orderAmountCents)))
const linePoints = computed(() => trends.value.map((day, index) =>
  `${32 + index * 66.86},${204 - (day.userCount / maxUsers.value) * 178}`).join(' '))
const shortDate = (date: string) => date.slice(5).replace('-', '/')
const yuan = (cents: number) => (cents / 100).toFixed(2)

const load = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const [counts, dailyTrends] = await Promise.all([getAdminDashboardSummary(), getAdminDashboardTrends()])
    trends.value = dailyTrends

    summaries.value = [
      { domain: 'users', label: '用户', count: counts.users, detail: '已注册普通用户', mark: '人' },
      { domain: 'courses', label: '课程', count: counts.courses, detail: `${counts.publishedCourses} 门已发布`, mark: '课' },
      { domain: 'group-buys', label: '拼团', count: counts.groupBuys, detail: '全部拼团活动', mark: '团' },
      { domain: 'seckills', label: '秒杀', count: counts.seckills, detail: '全部秒杀活动', mark: '秒' },
      { domain: 'exams', label: '考试', count: counts.exams, detail: `${counts.publishedExams} 场已发布`, mark: '考' },
      { domain: 'coupons', label: '优惠券', count: counts.coupons, detail: `${counts.enabledCoupons} 张已启用`, mark: '券' },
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
            <small>{{ item.detail }}</small>
          </div>
        </article>
      </div>

      <div class="dashboard-charts">
        <article class="chart-card" data-chart="users">
          <div class="chart-heading">
            <div><p>用户趋势</p><h2>近 15 日用户数量增长</h2></div>
            <span>每日累计普通用户数 · 最高 {{ maxUsers }} 人</span>
          </div>
          <div v-if="trends.length" class="chart-scroll">
            <div class="chart-inner">
              <svg class="user-chart" viewBox="0 0 1000 220" preserveAspectRatio="none" role="img" aria-label="近 15 日每日累计普通用户数折线图">
                <line v-for="y in [26, 115, 204]" :key="y" x1="32" :y1="y" x2="968" :y2="y" class="chart-gridline" />
                <polyline :points="linePoints" fill="none" stroke="#2878ff" stroke-width="3" vector-effect="non-scaling-stroke" />
                <circle v-for="(day, index) in trends" :key="day.date" :cx="32 + index * 66.86" :cy="204 - day.userCount / maxUsers * 178" r="4" fill="#2878ff" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke">
                  <title>{{ day.date }}：{{ day.userCount }} 人</title>
                </circle>
              </svg>
              <div class="chart-dates"><span v-for="day in trends" :key="day.date">{{ shortDate(day.date) }}</span></div>
            </div>
          </div>
          <p v-else class="chart-empty">暂无趋势数据</p>
        </article>

        <article class="chart-card" data-chart="orders">
          <div class="chart-heading">
            <div><p>订单趋势</p><h2>近 15 日订单数量与金额</h2></div>
            <span>按支付日统计，已退款订单不计入</span>
          </div>
          <div class="chart-legend"><span><i class="legend-orders"></i>订单数量（单，最高 {{ maxOrders }}）</span><span><i class="legend-amount"></i>实付金额（元，最高 {{ yuan(maxAmount) }}）</span></div>
          <div v-if="trends.length" class="chart-scroll">
            <div class="chart-inner order-chart">
              <div v-for="day in trends" :key="day.date" class="bar-day">
                <div class="bar-pair">
                  <span class="bar bar--orders" :style="{ height: `${day.orderCount / maxOrders * 100}%` }" :title="`${day.date}：${day.orderCount} 单`"></span>
                  <span class="bar bar--amount" :style="{ height: `${day.orderAmountCents / maxAmount * 100}%` }" :title="`${day.date}：¥${yuan(day.orderAmountCents)}`"></span>
                </div>
                <small>{{ shortDate(day.date) }}</small>
              </div>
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
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.summary-card { position: relative; display: grid; grid-template-columns: 44px 1fr; gap: 14px; min-height: 172px; padding: 22px; overflow: hidden; border: 1px solid #e0e7f0; border-radius: 16px; background: #fff; }
.summary-card::after { position: absolute; right: -24px; bottom: -42px; width: 110px; height: 110px; border: 18px solid #f0f5fb; border-radius: 50%; content: ''; }
.summary-card__mark { display: grid; width: 44px; height: 44px; place-items: center; border-radius: 13px; color: #164f9a; background: #e8f1ff; font-family: 'Songti SC', serif; font-size: 18px; font-weight: 800; }
.summary-card p { margin: 2px 0 0; color: #52637a; font-size: 13px; font-weight: 800; }
.summary-card strong { display: block; margin-top: 8px; color: #142844; font-size: 34px; line-height: 1; }
.summary-card small { display: block; margin-top: 8px; color: #8995a8; }
.dashboard-state { padding: 40px; color: #718097; text-align: center; }
.dashboard-charts { display: grid; gap: 16px; margin-top: 20px; }
.chart-card { min-width: 0; padding: 24px 26px 22px; border: 1px solid #e0e7f0; border-radius: 16px; background: #fff; }
.chart-heading { display: flex; align-items: end; justify-content: space-between; gap: 16px; }
.chart-heading p { margin: 0 0 5px; color: #2878ff; font-size: 12px; font-weight: 800; }
.chart-heading h2 { margin: 0; color: #142844; font-size: 19px; }
.chart-heading > span { color: #8190a4; font-size: 12px; }
.chart-scroll { overflow-x: auto; margin-top: 20px; }
.chart-inner { min-width: 720px; }
.user-chart { display: block; width: 100%; height: 220px; overflow: visible; }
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
@media (max-width: 1180px) { .summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .summary-grid { grid-template-columns: 1fr; } .chart-card { padding: 20px 16px; } .chart-heading { align-items: start; flex-direction: column; } }
</style>
