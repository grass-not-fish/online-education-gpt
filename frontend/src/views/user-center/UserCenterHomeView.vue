<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { listFavoriteCourses } from '@/services/favoriteService'
import { listLearningRecords } from '@/services/learningService'
import { listApiOrders } from '@/services/orderService'
import { useAuthStore } from '@/stores/authStore'

const authStore = useAuthStore()
const counts = ref({ learning: 0, completed: 0, orders: 0, favorites: 0 })

onMounted(async () => {
  if (authStore.session?.role !== 'user') return
  const userId = authStore.session.userId
  const [records, orders, favorites] = await Promise.all([
    listLearningRecords(userId),
    listApiOrders(userId),
    listFavoriteCourses(userId),
  ])
  counts.value = {
    learning: records.length,
    completed: records.filter((record) => record.completed).length,
    orders: orders.length,
    favorites: favorites.length,
  }
})
</script>

<template>
  <section class="overview-page">
    <header><p>LEARNER DESK</p><h1>{{ authStore.currentUser?.nickname ?? '知序学员' }}，继续沿着路径前进</h1><span>学习记录会在访问章节时自动更新，无需手动标记完成。</span></header>
    <div class="metric-grid"><RouterLink to="/user/study-records"><span>学习课程</span><strong>{{ counts.learning }}</strong></RouterLink><RouterLink to="/user/study-records"><span>已学完</span><strong>{{ counts.completed }}</strong></RouterLink><RouterLink to="/user/orders"><span>购买记录</span><strong>{{ counts.orders }}</strong></RouterLink><RouterLink to="/user/favorites"><span>课程收藏</span><strong>{{ counts.favorites }}</strong></RouterLink></div>
    <aside><div><p>下一步</p><h2>选择一门课，继续今天的学习</h2></div><RouterLink to="/user/study-records">查看学习记录</RouterLink></aside>
  </section>
</template>

<style scoped lang="scss">
.overview-page>header{padding:32px;border-radius:22px;color:#fff;background:radial-gradient(circle at 85% 20%,rgba(47,125,244,.45),transparent 30%),var(--zx-navy-900)}.overview-page header p{margin:0;color:var(--zx-gold-500);font-size:10px;font-weight:800;letter-spacing:.16em}.overview-page h1{max-width:700px;margin:12px 0;font-family:var(--zx-font-display);font-size:clamp(28px,4vw,42px)}.overview-page header span{color:#b8c8db}.metric-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:18px}.metric-grid a{display:flex;align-items:end;justify-content:space-between;min-height:120px;padding:20px;border:1px solid var(--zx-border);border-radius:16px;color:var(--zx-ink-600);background:#fff}.metric-grid strong{color:var(--zx-navy-900);font-family:var(--zx-font-display);font-size:34px}.overview-page aside{display:flex;align-items:center;justify-content:space-between;margin-top:18px;padding:24px 28px;border:1px solid #eadba9;border-radius:18px;background:var(--zx-gold-100)}.overview-page aside p{margin:0;color:#8d6b18;font-size:11px;font-weight:800}.overview-page aside h2{margin:6px 0 0;color:var(--zx-navy-900);font-size:19px}.overview-page aside a{padding:10px 16px;border-radius:999px;color:#fff;background:var(--zx-navy-900);font-size:13px;font-weight:700}@media(max-width:900px){.metric-grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:560px){.overview-page>header{padding:24px}.metric-grid{grid-template-columns:1fr 1fr}.metric-grid a{align-items:flex-start;flex-direction:column}.overview-page aside{align-items:flex-start;flex-direction:column;gap:18px}}
</style>
